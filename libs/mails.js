const { mailtrapClient, mailtrapSender } = require('../config/mailtrap.config');
const { EMAIL_TEMPLATE } = require('./emailTemplate');
function sendEmail(email,reply) {
    const recipients = [
        {
            email,
        }
    ];
    mailtrapClient.send({
        from: mailtrapSender,
        to: recipients,
        subject: "در پاسخ به فرم تماس با ما سایت نورا پارت",
        html: EMAIL_TEMPLATE.replace('{reply}',reply) ,
    })
}

module.exports = { sendEmail };
