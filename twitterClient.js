/**
 * Twitter Client Configuration for v1.1 API using twitter-api-v2 package
 * 
 * This file sets up the Twitter client to use the Standard v1.1 API
 * with OAuth 1.0a authentication while maintaining compatibility with twitter-api-v2.
 */

require("dotenv").config({ path: __dirname + "/.env" });
const { TwitterApi } = require("twitter-api-v2");

// Set up OAuth credentials from environment variables
const client = new TwitterApi({
  appKey: process.env.API_KEY,
  appSecret: process.env.API_SECRET,
  accessToken: process.env.ACCESS_TOKEN,
  accessSecret: process.env.ACCESS_SECRET,
});

// Create bearer client if needed for any read-only operations
const bearer = new TwitterApi(process.env.BEARER_TOKEN);

// Export clients
// Note: We'll use client.v1 instead of client.v2 in our implementation
const twitterClient = client;
const twitterBearer = bearer.readOnly;

module.exports = { twitterClient, twitterBearer };