# Twitter Bot - Automated Support & Engagement

A powerful, automated Twitter Bot platform built with Node.js. Designed to provide 24/7 automated customer support, prioritize urgent inquiries, and keep your audience engaged through DMs and mentions.

## 🚀 Features

-   **Automated DM & Mention Replies**: Responds instantly to common questions using a keyword-based FAQ system.
-   **Smart Tagging & Prioritization**: Automatically categorizes incoming messages as `URGENT`, `SUPPORT`, or `FEEDBACK`.
-   **Multi-API Support**: Compatible with both Twitter API v1.1 and v2.
-   **Management API**: RESTful endpoints to monitor bot status, view prioritized messages, and send manual tweets.
-   **Scheduled Tweets**: Automated "heartbeat" or update tweets via cron jobs.

## 🛠 Technology Stack

-   **Runtime**: Node.js
-   **API Framework**: Express
-   **Twitter Integration**: `twitter-api-v2`
-   **Scheduling**: `cron`
-   **Configuration**: `dotenv`

## 📋 Prerequisites

-   [Node.js](https://nodejs.org/) (v14 or higher)
-   A [Twitter Developer Account](https://developer.twitter.com/en/portal/dashboard) with an App created.
-   App permissions set to "Read and Write" and "Direct Messages".

## ⚙️ Installation & Setup

1.  **Clone the Repository**:
    ```bash
    git clone https://github.com/your-username/twitter-bot.git
    cd twitter-bot
    ```

2.  **Install Dependencies**:
    ```bash
    npm install
    ```

3.  **Configure Environment Variables**:
    Copy the example environment file and fill in your credentials:
    ```bash
    cp .env.example .env
    ```
    *Edit `.env` and add your Consumer Keys, Access Tokens, and Bearer Token.*

## 🚀 Usage

### Starting the Bot (v1.1 API)
The default command runs `index.js`, which is optimized for standard v1.1 endpoints:
```bash
npm start
```

### Starting the Bot (v2 API)
To use the modern v2 endpoints:
```bash
node index-v2.js
```

## 🔌 API Endpoints

-   `GET /api/messages`: Retrieve all tagged messages sorted by priority.
-   `POST /api/messages/:id/process`: Mark a specific message as resolved.
-   `POST /api/tweet`: Send a manual tweet via the bot.
-   `GET /api/check-mentions`: Manually trigger a check for new mentions.

## 📄 License

This project is licensed under the ISC License.
