import { validationResult } from "express-validator";
import bcrypt from "bcrypt";
import prisma from "../lib/prisma.js";
import { passport } from "../config/passport.js";
import multer from "multer";
import fs from "node:fs/promises";
import supabase from "../lib/supabase.js";
import { folderValidation, fileValidation, formValidation} from "../utils/middleware/validation.js"

const upload = multer({
    dest: "client/uploads",
    limits: { fileSize: 5 * 1024 * 1024}
})



const getHomeController = async (req, res, next) => {
    try {
        const loneFiles = await prisma.file.findMany({
            where: {
                user_id: req.user.id,
                folder_id: null
            }
        });
        const errors = req.session.errors || [];
        delete req.session.errors;

        res.render("home", {user: req.user, loneFiles, errors});
    }catch (err) {
        console.error(err);
        return next(err);
    }
};

const getFolderController = (req, res) => {
    res.render("folder");
};

const getSignupController = (req, res) => {
    const form_data = req.session.form_data || null;
    const errors = req.session.errors || [];
    delete req.session.form_data;
    delete req.session.errors;
    res.render("sign-up", {form_data, errors})
}

const postSignupController = [
    formValidation,

    async (req, res, next) => {
        // validate form
        const errors = validationResult(req);
        const {first_name, last_name, email, username, password} = req.body;

        if (!errors.isEmpty()) {
            req.session.form_data = {first_name, last_name, email, username};
            req.session.errors = errors.array();
            return res.redirect("/sign-up");
        }

        try {
            const hashedPassword = await bcrypt.hash(password, 10);
            const user = await prisma.user.create({
                data: {
                    first_name,
                    last_name,
                    email,
                    username,
                    hash: hashedPassword
                }
            });

            return res.redirect("/login")
        }catch(error) {
            if (error.code === "P2002") {
                req.session.errors = [{msg: "User already exists"}];
                return res.redirect("/sign-up");
            }
            console.error(error)
            return next(error);
        }
    }
]

const getLoginController = (req, res) => {
    res.render("login-form")
}

const postLoginController = (req, res) => {
    passport.authenticate("local", {
        successRedirect: "/home",
        failureRedirect: "/login",
        failureMessage: true,
    })(req, res);
}

const getLogoutController = (req, res, next) => {
    req.logout((err) => {
        if (err) {
            return next(err);
        }
        res.redirect("/login");
    });
}

// need to setup validation to confirm file type
const postUploadFileController = [
    (req, res, next) => {
        upload.single("uploaded_file")(req, res, (err) => {
            if (err) {
                // turn Multer error into errors array
                req.session.errors = [{msg: err.message}];
                return res.redirect("/home");
            }

            next();
        });
    },
    fileValidation,
    async (req, res, next) => {
        const errors = validationResult(req);

        // error handling
        if (!errors.isEmpty()) {
            try {
                if (req.file) {
                    await fs.unlink(req.file.path);
                }

                req.session.errors = errors.array();
                return res.redirect("/home");

            } catch (err) {
                console.error(err);
            }

            req.session.errors = errors.array();
            return res.redirect("/home");
        }

        // get file/folder variables
        const folderId = req.body?.folder_id ?  Number(req.body.folder_id) : null;
        const file = req.file;

        try {
            // check folder
            if (folderId) {
                const folder = await prisma.folder.findFirst({
                    where: {
                        user_id: req.user.id,
                        id: folderId
                    }
                });
                if (!folder) {return next(new Error("You don't own this"))}
            }

            // upload file to supabase
            const fileBuffer = await fs.readFile(req.file.path);
            const storagePath = `${req.user.id}/${req.file.filename}`
            const { error } = await supabase.storage
                .from("user-files")
                .upload(storagePath, fileBuffer, {
                    contentType: req.file.mimetype
                });

            if (error) {
                console.error(error);
                return next(error);
            }

            // create prisma record if supabase succeeds
            const uploadedFile = await prisma.file.create({
                data: {
                    user_id: req.user.id,
                    name: file.filename,
                    sizeByte: file.size,
                    folder_id: folderId,
                    file_path: storagePath,
                    original_name: file.originalname
                }
            })

        }catch(err) {
            console.error(err);
        }finally {
            if (req.file) {
                await fs.unlink(req.file.path);
            }
        }
        res.redirect("/home");
    }
]

const postAddFolderController = [
    folderValidation,

    async (req, res, next) => {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            req.session.errors = errors.array();
            return res.redirect("/home");
        }

        try {
            await prisma.folder.create({
                data: {
                    name: req.body.folder_name,
                    user_id: req.user.id
                }
            })
        }catch(err) {
            console.error(err);
            return next(err);
        }
        res.redirect("/home");
    }
]

const postEditFolderController = [
    folderValidation,

    async (req, res, next) => {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            req.session.errors = errors.array();
            return res.redirect("/home");
        }

        try {
            const newName = req.body.folder_name;
            const id = Number(req.params.id);
            await prisma.folder.update({
                where: { id, user_id: req.user.id },
                data: {name: newName}
            })
        }catch(err) {
            console.error(err);
            return next(err)
        }
        res.redirect("/home");
    }
];

const deleteFolderController = async (req, res, next) => {
    try {
        const id = Number(req.params.id);
        // get all file_paths in folder
        const folder = await prisma.folder.findFirst({
            where: {
                id,
                user_id: req.user.id
            },
            select: {
                files: {
                    select: {
                        file_path: true
                    }
                }
            }
        });
        const filePaths = folder?.files.map(file => file.file_path) ?? [];
        if (!folder) {
            return res.sendStatus(404);
        }

        // delete folder files from supabase
        if (filePaths.length > 0) {
            const { error } = await supabase.storage
                .from("user-files")
                .remove(filePaths)
            if (error) {
                console.error(error);
                return next(error);
            }
        }
        

        // delete folder record
        await prisma.folder.delete({
            where: {
                id,
                user_id: req.user.id
            },
        });
        res.sendStatus(204);
    }catch(err) {
        console.error(err);
        next(err);
    }
}

const deleteFileController = async (req, res, next) => {
    try {
        const id = Number(req.params.id) ? Number(req.params.id) : null;
        const file = await prisma.file.findUnique({where: {id: id, user_id: req.user.id}, select: {file_path: true}})
        if (!file) {return res.sendStatus(404)};

        // delete file from supabase
        const { data, error } = await supabase.storage
            .from("user-files")
            .remove([file.file_path])
        if (error) {
            console.error(error);
            return next(error);
        }
        
        // delete file record
        await prisma.file.delete({
            where: {
                id: id,
                user_id: req.user.id
            },
            select: {file_path: true}
        });

        res.sendStatus(204);
    }catch(err) {
        console.error(err);
        return next(err);
    }
}


const downloadFileController = async (req, res, next) => {
    try {
        const id = Number(req.params.id);
        const shareId = req.query.shareId;
        let file;
        if (shareId) {
            file = await prisma.file.findUnique({
                where: {
                    id: id,
                    folder: {
                        share: {
                            some: {
                                id: shareId,
                                OR: [
                                    { expiration: null },
                                    { expiration: { gt: new Date() } }
                                ]
                            }
                        }
                    }
                },
                select: {
                    file_path: true,
                    original_name: true
                }
            });
        } else {
            file = await prisma.file.findUnique({
                where: {
                    id: id,
                    user_id: req.user.id
                },
                select: {
                    file_path: true,
                    original_name: true
                }
            });
        }

        if (!file) {
            return res.sendStatus(404);
        }

        const { data, error } = await supabase.storage
            .from("user-files")
            .download(file.file_path);
        if (error) return next(error);

        const arrayBuffer = await data.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);


        res.attachment(file.original_name);
        return res.send(buffer);
    }catch (err) {
        next(err);
    }

}

const getFileController = async (req, res, next) => {
    const id = Number(req.params.id)
    const file = await prisma.file.findUnique({
        where: {
            user_id: req.user.id,
            id: id
        },
        select: {
            id: true,
            created_at: true,
            sizeByte: true,
            original_name: true
        }
    });
    if (!file) {
        return res.sendStatus(404);
    }
    res.json(file);
}

const postCreateShareController = async (req, res, next) => {
    const user_id = req.user.id;
    const folder_id = Number(req.body.folder_id);
    const expiration = new Date(req.body.expires_at) ?? null;
    if (!user_id || !folder_id) { return res.sendStatus(404); }

    const userFolder = await prisma.folder.findUnique({
        where: {
            user_id,
            id: folder_id
        }
    });
    if (!userFolder) {
        return res.sendStatus(404);
    }

    try {
        await prisma.share.create({
            data: {
                user_id,
                folder_id,
                expiration
            }
        })
    }catch(err) {
        console.error(err);
        return next(err);
    }

    res.redirect("/home");
};

const getShareFolderController = async (req, res, next) => {
    try {
        const shareId = req.params.shareId;
        const shares = await prisma.share.findMany({
            where: {
                id: shareId,
                OR: [
                    { expiration: null },
                    { expiration: { gt: new Date() } }
                ]
            },
            include: {
                folder: {
                    include: {
                        files: {
                            select: {
                                original_name: true,
                                file_path: true,
                                created_at: true,
                                sizeByte: true,
                                id: true
                            }
                        }
                    }
                }
            }
        });
        console.log(shares);
        if (shares.length > 0) {
            return res.render("share-folder-page", {shares})
        }

        res.redirect("/home");
    }catch(err) {
        console.error(err);
        next()
    }
}


export {
    getHomeController,
    getFileController,
    getFolderController,
    getSignupController,
    postSignupController,
    getLoginController,
    postLoginController,
    getLogoutController,
    postUploadFileController,
    postAddFolderController,
    postEditFolderController,
    deleteFolderController,
    deleteFileController,
    downloadFileController,
    postCreateShareController,
    getShareFolderController
}