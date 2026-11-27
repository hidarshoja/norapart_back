const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const path = require('path');
const dotenv = require('dotenv');
const db = require('./models/index');
const authRoutes = require('./routes/auth.routes');
const productRoutes = require('./routes/product.routes');
const categoryRoutes = require('./routes/category.routes');
const provinceRoutes = require('./routes/province.routes');
const orderRoutes = require('./routes/order.routes');
const settingRoutes = require('./routes/setting.routes');
const userRoutes = require('./routes/user.routes');
const questionRoutes = require('./routes/question.routes');
const blogRoutes = require('./routes/blog.routes');
const commentRoutes = require('./routes/comment.routes');
const ProductCommentRoutes = require('./routes/product-comment.routes');
const contactRoutes = require('./routes/contact.routes');
const notificationRoutes = require('./routes/notification.routes');
const torobProductRoutes = require('./routes/torob.routes');
const emallsRoutes = require('./routes/emalls.routes');
dotenv.config();

// ! init app
const app = express(); 
app.use(express.json({ limit: "50mb" }));
app.use(cookieParser());
 
app.use(cors({
    origin: true, 
    credentials: true, 
}));

// ! static
const storagePath = path.join('storage', 'products');
const categoryPath = path.join('storage', 'categories');
const blogPath = path.join('storage', 'blogs');

app.use('/products', express.static(storagePath));
app.use('/categories', express.static(categoryPath));
app.use('/blogs', express.static(blogPath));

// ! middleware
app.use((req, res, next) => {
    console.log( req.method, req.path);
    next();
});

// ! routes
app.use(require('./routes/storefront.routes').createStorefrontRouter(db));
app.get('/', (req, res) => {
    res.send("Welcome to the API");
});
app.use("/api/auth", authRoutes);
app.use("/api/product", productRoutes);
app.use("/api/category", categoryRoutes);
app.use("/api/province", provinceRoutes);
app.use("/api/order", orderRoutes);
app.use("/api/setting", settingRoutes);
app.use("/api/user", userRoutes);
app.use("/api/question", questionRoutes);
app.use("/api/blog", blogRoutes);
app.use("/api/comment", commentRoutes);
app.use("/api/product-comment", ProductCommentRoutes);
app.use("/api/contact", contactRoutes);
app.use('/api/notification',notificationRoutes)
app.use('/api/v1/torob',torobProductRoutes)
app.use('/api/emalls', emallsRoutes);
// ! start server
const PORT = process.env.PORT || 5000;
db.sequelize.sync().then(() => {
    app.listen(PORT, () => {
        console.log(`server is running on port ${PORT}`);
    })
})

