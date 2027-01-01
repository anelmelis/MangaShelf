import * as model from "../models/user.model.js";

export async function getUsers(req, res) {
    const users = await model.listUsers();

    res.status(200).json(users);
}

export async function getUser(req, res) {
    const user = await model.findUserById(req.mangaId);

    if (!user) {
        return res.status(404).json({
            error: "User not found"
        });
    }

    res.status(200).json(user);
}