const { Sequelize, DataTypes } = require('sequelize');
const config = require('../config/config');
const defineRelations = require('../config/relations');
// ! imports models
const User = require('./User');
const RefreshToken = require('./RefreshToken');
const Product = require('./Product');
const Category = require('./Category');
const ProductImage = require('./ProductImage');
const Province = require('./Province');
const City = require('./City');
const Order = require('./Orders');
const Address = require('./Address');
const TotalPrice = require('./TotalPrice');
const IpAddress = require('./IpAddress');
const Question = require('./Question');
const Blog = require('./Blog');
const BlogComment = require('./BlogComment');
const BlogReplyComment = require('./BlogReplyComment');
const ProductComment = require('./ProductComment');
const Contact = require('./Contact');
const Notification = require('./Notification');
const Option = require('./Option');
const Suggestion = require('./Suggestion');
const SuggestionList = require('./SuggestionList');
const Payment = require('./Payment');
const Request = require('./Request');
const conf = config.development;

const sequelize = new Sequelize(
  conf.database,
  conf.username,
  conf.password,
  { host: conf.host, port: conf.port, dialect: conf.dialect, logging: conf.logging, timezone: conf.timezone }
);

// Schema upgrades are explicit: npm run migrate:product-seo.

const db = {};
db.sequelize = sequelize;
db.Sequelize = Sequelize;

// ! table definitions
db.User = User(sequelize, DataTypes);
db.RefreshToken = RefreshToken(sequelize, DataTypes);
db.Category = Category(sequelize, DataTypes);
db.Product = Product(sequelize, DataTypes);
db.ProductSlug = require('./ProductSlug')(sequelize, DataTypes);
db.ProductImage = ProductImage(sequelize, DataTypes);
db.Province = Province(sequelize, DataTypes);
db.City = City(sequelize, DataTypes);
db.Order = Order(sequelize, DataTypes);
db.Address = Address(sequelize, DataTypes);
db.TotalPrice = TotalPrice(sequelize, DataTypes);
db.IpAddress = IpAddress(sequelize,DataTypes)
db.Question = Question(sequelize, DataTypes)
db.Blog = Blog(sequelize, DataTypes)
db.BlogComment = BlogComment(sequelize, DataTypes)
db.BlogReplyComment = BlogReplyComment(sequelize, DataTypes)
db.ProductComment = ProductComment(sequelize, DataTypes)
db.Contact = Contact(sequelize, DataTypes)
db.Notification = Notification(sequelize, DataTypes)
db.Option = Option(sequelize, DataTypes)
db.Suggestion = Suggestion(sequelize, DataTypes)
db.SuggestionList = SuggestionList(sequelize, DataTypes)
db.Payment = Payment(sequelize, DataTypes)
db.Request = Request(sequelize, DataTypes)

// ! relations
defineRelations(db)


module.exports = db;
