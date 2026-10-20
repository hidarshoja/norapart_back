const { MailtrapClient } = require('mailtrap');
const dotenv = require('dotenv');
dotenv.config()
const TOKEN = process.env.MAILTRAP_TOKEN;

const mailtrapClient = new MailtrapClient({
    token: TOKEN,
});

const mailtrapSender = {
    email: "hello@demomailtrap.com",
    name: "Norapart Support",
};

module.exports = { mailtrapClient, mailtrapSender };
