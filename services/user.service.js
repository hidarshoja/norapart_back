const db = require('../models/index');
const bcrypt = require('bcryptjs');
const userExist = async (phone) => {
    const user = await db.User.findOne({ where: { phone } });
    return user;
}

const userExistById = async (id) => {
    const user = await db.User.findOne({ where: { id }, attributes: {exclude:['createdAt','updatedAt']} });
    return user;
}

const createNewUser = async (body) => {
    const salt = await bcrypt.genSalt(10);
    body.password = await bcrypt.hash(body.password, salt);

    const user = await db.User.create({ 
        first_name: body.first_name,
        last_name: body.last_name,
        email: body.email,
        phone: body.phone,
        password: body.password
     });
    return user;
}

module.exports = { userExist, userExistById, createNewUser };
