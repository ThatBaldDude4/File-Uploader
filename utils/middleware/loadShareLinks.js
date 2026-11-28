import prisma from "../../lib/prisma.js";
import "dotenv/config";

export default async function loadShareLinks(req, res, next) {
    if (req.user) {
        try {
            const id = Number(req.user.id);
            const linksId = await prisma.share.findMany({
            where: {
                user_id: id,
            }
            });

            res.locals.share_links = linksId.map(({id}) => `${process.env.BASE_URL}/home/share/${id}`);
        }catch(err) {
            console.error(err);
            next(err);
        }
    }
    next();
}