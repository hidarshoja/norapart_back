const db = require('../models/index');
const { Op,Sequelize } = require('sequelize');
const { generateHardwareHash, getLocalIPAddress, getMacAddress } = require('../libs/get-ip');
const moment = require('moment');
const { getStartOfDay, getStartOfMonthPersian } = require('../libs/get-time');
const createViews = async(req,res)=>{
    try {
       // const ipAddress = getLocalIPAddress()
       const ipAddress = req.body.unique_id

        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);
        const todayEnd = new Date();
        todayEnd.setHours(23, 59, 59, 999);

        // Check if the IP has already been saved today
        const existingEntry = await db.IpAddress.findOne({
            where: {
                ip_address: ipAddress,
                createdAt: {
                    [Op.between]: [todayStart, todayEnd],
                },
            },
        });

        if (existingEntry) {
            return res.status(400).json({ message: 'IP address has already been saved today.' });
        }

        // Save the new IP
        await db.IpAddress.create({ ip_address: ipAddress, createdAt: new Date() });
        res.status(201).json({ message: 'IP address saved successfully.' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'An error occurred while saving the IP address.' });
    }
}

//! get count of view in ip address
const getDailyIpCounts = async (req,res) => {
    try {
        const date30DaysAgo = moment().subtract(30, 'days').format('YYYY-MM-DD 00:00:00'); // Start date
        const today = moment().format('YYYY-MM-DD 23:59:59');

        const results = await db.IpAddress.findAll({
            attributes: [
                [Sequelize.fn('DATE', Sequelize.col('createdAt')), 'date'], // Format to date
                [Sequelize.fn('COUNT', Sequelize.col('id')), 'count'], // Count records
            ],
            where: {
                createdAt: {
                    [Op.between]: [date30DaysAgo, today], // Between last 30 days
                },
            },
            group: [Sequelize.fn('DATE', Sequelize.col('createdAt'))], // Group by date
            order: [[Sequelize.fn('DATE', Sequelize.col('createdAt')), 'ASC']], // Sort by date
            raw: true, // Return raw JSON results
        });

        // Map the database results into a dictionary for faster lookup
        const countsMap = results.reduce((acc, row) => {
            acc[row.date] = parseInt(row.count, 10);
            return acc;
        }, {});

        // Generate all dates from the past 30 days
        const formattedResults = [];
        for (let i = 0; i <= 30; i++) {
            const currentDate = moment(date30DaysAgo).add(i, 'days').format('YYYY-MM-DD');
            formattedResults.push({
                date: currentDate,
                count: countsMap[currentDate] || 0, // Use 0 if no count exists for the date
            });
        }

        return res.status(200).json({data:formattedResults,counts:results.length});
    } catch (error) {
        console.error('Error fetching daily IP counts:', error);
    }
};

// ! get income by day,month,year
const getIncome = async (req,res) => {
    try {
        // Calculate total price for today
        const todayStart = getStartOfDay();
        const totalPriceToday = await db.TotalPrice.sum('total_price', {
            where: {
                createdAt: {
                    [Op.gte]: todayStart,
                },
            },
        });

        // Calculate total price for the current month
        const monthStart = getStartOfMonthPersian();
        const totalPriceMonth = await db.TotalPrice.sum('total_price', {
            where: {
                createdAt: {
                    [Op.gte]: monthStart,
                },
            },
        });

        // Calculate total price for all time
        const totalPriceAll = await db.TotalPrice.sum('total_price');

        const users = await db.User.count({where:{
            role:"user"
            }});

        // Respond with all results
        res.json({
            totalPriceToday: totalPriceToday || 0,
            totalPriceMonth: totalPriceMonth || 0,
            totalPriceAll: totalPriceAll || 0,
            users
        });
    } catch (err) {
        console.error(err);
        res.status(500).send('Internal Server Error');
    }
}

// ! get all options
const getAllOptions = async(req,res)=>{
    try{
        const options = await db.Option.findAll()
        return res.status(200).json(options)
    }catch (e) {
        console.log(e)
        return res.status(500).json({error:e});
    }
}

// ! get all options
const updateOptions = async(req,res)=>{
    try{
        const updates = req.body; // Expecting an array of objects
        if (!Array.isArray(updates) || updates.length === 0) {
            return res.status(400).json({ error: "مقدار خالی است" });
        }

        const options = updates.map((update) => {


            return db.Option.update(update, {
                where: { key: update.key },
            });
        });
        return res.status(200).json(options)
    }catch (e) {
        console.log(e)
        return res.status(500).json({error:e});
    }
}

// ! get by keys
const getByKey = async (req,res)=>{
    const {key} = req.params;
    try {
        const option = await db.Option.findOne({where: {key}})
        if (!option) {
            return  res.status(404).json({msg:'تنظیمات یافت نشد'})
        }
        return res.status(200).json(option)
    }catch (e) {
        console.log(e)
        return res.status(500).json({error:e});
    }
}

module.exports = { createViews, getDailyIpCounts, getIncome, getAllOptions, updateOptions, getByKey };
