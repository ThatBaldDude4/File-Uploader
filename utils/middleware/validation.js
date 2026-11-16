import { body } from "express-validator";
import prisma from "../../lib/prisma.js";
import path from "node:path";

const formValidation = [
    body("first_name")
        .isLength({min: 1, max: 255})
        .withMessage("First name must be between 1 - 255 characters"),
    body("last_name")
        .isLength({min: 1, max: 255})
        .withMessage("Last name must be between 1 - 255 characters"),
    body("username")
        .isLength({min: 1, max: 255})
        .withMessage("Username must be between 1 - 255 characters long")
        .custom(async (username) => {
            const user = await prisma.user.findUnique({
                where: {username}
            });

            if (user) {
                throw new Error("Username already in use")
            }

            return true;
        }),
    body("password")
        .isLength({min: 1, max: 255})
        .withMessage("Password must be between 1 - 255 characters"),
    body("email")
        .trim()
        .isEmail()
        .withMessage("Must enter a valid email")
        .custom(async (email) => {
            const user = await prisma.user.findUnique({
                where: {email}
            });

            if (user) {
                throw new Error("Email already in use")
            }

            return true;
        }),
    body("confirm_password")
        .custom((value, { req }) => {
            return value === req.body.password;
        })
        .withMessage("Passwords do not match")
]

const fileValidation = [
    body("uploaded_file")
        .custom((value, { req }) => {
            if (!req.file) {
                throw new Error("No file uploaded");
            }
            const allowedExtensions = ['.jpg', '.png', '.jpeg', '.webp'];
            const fileExt = path.extname(req.file.originalname).toLowerCase();
            const maxSize = 8 * 1024 * 1024 * 1024;
            if (!allowedExtensions.includes(fileExt)) {
                console.log("invalid file type")
                throw new Error("Invalid file type")
            }

            if (req.file.size > maxSize) {
                throw new Error("File to large")
            }

            return true
        })
]

const folderValidation = [
    body("folder_name")
        .isLength({min: 1, max: 255})
        .withMessage("Name must be between 1 - 255 characters")
]

export {
    folderValidation,
    fileValidation,
    formValidation
}