# Selso Messaging Gateway - Engineering Documentation

## 📋 Table of Contents
1. [Overview](#overview)
2. [Architecture](#architecture)
3. [Technology Stack](#technology-stack)
4. [API Endpoints](#api-endpoints)
5. [WhatsApp Integration](#whatsapp-integration)
6. [Pub/Sub Integration](#pubsub-integration)
7. [Local Development](#local-development)
8. [Deployment](#deployment)
9. [Testing](#testing)
10. [Security](#security)
11. [Monitoring & Logging](#monitoring--logging)
12. [Troubleshooting](#troubleshooting)

## 🎯 Overview

The Selso Messaging Gateway is a Node.js microservice that serves as the central hub for WhatsApp Business API and Facebook Messenger integration. It handles incoming messages from both platforms, normalizes them, publishes to Google Cloud Pub/Sub, and manages automated responses.

**Key Features:**
- WhatsApp Business API webhook handling
- Facebook Messenger webhook handling
- Multi-platform message normalization and processing
- Google Cloud Pub/Sub integration
- Platform-specific automated responses
- Environment-based configuration
- Unified message processing pipeline

## 🏗️ Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   WhatsApp      │    │                 │    │ Messaging Gateway│    │ Google Pub/Sub  │
│   Business API  │───►│                 │    │(asia-southeast1) │    │                 │
│                 │    │                 │    │                  │    │ • message.incoming│
│ • Webhook       │    │                 │    │ • Webhook Handler│───►│ • Event Publishing│
│ • Message Events│    │                 │    │ • Message Normalize│   │ • Topic Management│
│ • Status Updates│    │                 │    │ • Auto Response  │    └─────────────────┘
└─────────────────┘    │                 │    └──────────────────┘              │
                       │                 │                                     │
┌─────────────────┐    │                 │                                     │
│   Facebook      │───►│                 │                                     │
│   Messenger     │    │                 │                                     │
│                 │    │                 │                                     │
│ • Webhook       │    │                 │                                     │
│ • Message Events│    │                 │                                     │
│ • Postbacks     │    │                 │                                     │
└─────────────────┘    │                 │                                     │
                       │                 │                                     │
                       ▼                 ▼                                     ▼
                                              ┌─────────────────┐
                                              │ Message Logger  │
                                              │ (Cloud Function)│
                                              │                 │
                                              │ • Database Log  │
                                              │ • Message Store │
                                              └─────────────────┘
```

## 🛠️ Technology Stack

| Component | Technology | Version |
|-----------|------------|---------|
| **Runtime** | Node.js | 18-slim |
| **Framework** | Express.js | 5.1.0 |
| **Pub/Sub** | Google Cloud Pub/Sub | 5.2.0 |
| **Container** | Docker | Latest |
| **Deployment** | Google Cloud Run | - |
| **Port** | 8004 (Local), 8080 (Production) | - |

## 🔌 Port Configuration

| Environment | Port | URL |
|-------------|------|-----|
| **Local Development** | 8004 | `http://localhost:8004` |
| **Production** | 8080 | `https://messaging-gateway-72876957855.asia-southeast1.run.app` |

## 🔌 API Endpoints

### Base URL
- **Local**: `http://localhost:8004/`
- **Production**: `https://messaging-gateway-72876957855.asia-southeast1.run.app/`

### Endpoint Details

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| `GET` | `/webhook` | WhatsApp webhook verification | No |
| `POST` | `/webhook` | WhatsApp message processing | No |
| `GET` | `/webhook/messenger` | Messenger webhook verification | No |
| `POST` | `/webhook/messenger` | Messenger message processing | No |

### Request/Response Examples

#### 1. Webhook Verification (GET)
```http
GET /webhook?hub.mode=subscribe&hub.verify_token=mysecret-selso-token&hub.challenge=test123

Response (200):
test123
```

#### 2. WhatsApp Message Processing (POST)
```http
POST /webhook
Content-Type: application/json

{
  "entry": [
    {
      "changes": [
        {
          "value": {
            "messages": [
              {
                "from": "8801988005005",
                "text": {
                  "body": "Hello, this is a test message"
                }
              }
            ]
          }
        }
      ]
    }
  ]
}

Response (200):
OK
```

#### 3. Messenger Webhook Verification (GET)
```http
GET /webhook/messenger?hub.mode=subscribe&hub.verify_token=mysecret-selso-token-messenger&hub.challenge=test456

Response (200):
test456
```

#### 4. Messenger Message Processing (POST)
```http
POST /webhook/messenger
Content-Type: application/json

{
  "entry": [
    {
      "messaging": [
        {
          "sender": {
            "id": "123456789"
          },
          "message": {
            "text": "Hello from Messenger!"
          }
        }
      ]
    }
  ]
}

Response (200):
OK
```

## 📱 Platform Integration

### WhatsApp Configuration
```javascript
const WA_PHONE_NUMBER_ID = process.env.WA_PHONE_NUMBER_ID || '754314587769091';
const WA_ACCESS_TOKEN = process.env.WA_ACCESS_TOKEN || 'your_token_here';
const VERIFY_TOKEN = process.env.VERIFY_TOKEN || 'mysecret-selso-token';
```

### Messenger Configuration
```javascript
const MESSENGER_ACCESS_TOKEN = process.env.MESSENGER_ACCESS_TOKEN || 'your_messenger_token';
const MESSENGER_VERIFY_TOKEN = process.env.MESSENGER_VERIFY_TOKEN || 'mysecret-selso-token-messenger';
```

### WhatsApp Webhook Setup
1. **Webhook URL**: `https://messaging-gateway-72876957855.asia-southeast1.run.app/webhook`
2. **Verify Token**: `mysecret-selso-token`
3. **Subscribe to**: `messages`, `message_deliveries`, `message_reads`

### Messenger Webhook Setup
1. **Webhook URL**: `https://messaging-gateway-72876957855.asia-southeast1.run.app/webhook/messenger`
2. **Verify Token**: `mysecret-selso-token-messenger`
3. **Subscribe to**: `messages`, `messaging_postbacks`, `message_deliveries`, `message_reads`

### Message Types Supported

#### WhatsApp
- **Text Messages**: Standard text content
- **Template Messages**: Pre-approved template responses
- **Status Updates**: Message delivery status
- **Media Messages**: Images, videos, documents (future)

#### Messenger
- **Text Messages**: Standard text content
- **Rich Messages**: Structured messages with buttons
- **Quick Replies**: Interactive response options
- **Postbacks**: Button click events

### Auto-Response System

#### WhatsApp Auto-Response
```javascript
async function sendWhatsAppHelloWorldMessage(recipientPhoneNumber) {
  const messagePayload = {
    messaging_product: 'whatsapp',
    to: recipientPhoneNumber,
    type: 'template',
    template: {
      name: 'hello_world',
      language: {
        code: 'en_US'
      }
    }
  };
}
```

#### Messenger Auto-Response
```javascript
async function sendMessengerMessage(recipientId, messageText) {
  const messagePayload = {
    recipient: {
      id: recipientId
    },
    message: {
      text: messageText
    }
  };
}
```

## 🔄 Pub/Sub Integration

### Topic Configuration
- **Topic Name**: `message.incoming`
- **Message Format**: Normalized JSON structure
- **Publishing**: Automatic on message receipt

### Message Structure

#### WhatsApp Message
```json
{
  "platform": "whatsapp",
  "senderId": "8801988005005",
  "text": "Hello, this is a test message",
  "timestamp": "2025-08-23T22:18:51.283Z"
}
```

#### Messenger Message
```json
{
  "platform": "messenger",
  "senderId": "123456789",
  "text": "Hello from Messenger!",
  "timestamp": "2025-08-23T22:18:51.283Z"
}
```

### Publishing Logic
```javascript
// Platform-specific normalization
const normalizedMessage = {
  platform: platform, // 'whatsapp' or 'messenger'
  senderId: senderId, // phone number or Facebook user ID
  text: messageText,
  timestamp: new Date().toISOString()
};

const dataBuffer = Buffer.from(JSON.stringify(normalizedMessage));
const messageId = await pubSubClient.topic(topicName).publish(dataBuffer);
```

## 💻 Local Development

### Prerequisites
- Node.js 18+
- Docker (optional)
- Google Cloud SDK
- WhatsApp Business API access

### Setup Instructions

1. **Clone and Navigate**
   ```bash
   cd messaging-gateway
   ```

2. **Install Dependencies**
   ```bash
   npm install
   ```

3. **Environment Variables**
   ```bash
   # WhatsApp Configuration
   export WA_PHONE_NUMBER_ID="754314587769091"
   export WA_ACCESS_TOKEN="your_whatsapp_access_token"
   export VERIFY_TOKEN="mysecret-selso-token"
   
   # Messenger Configuration
   export MESSENGER_ACCESS_TOKEN="your_messenger_access_token"
   export MESSENGER_VERIFY_TOKEN="mysecret-selso-token-messenger"
   
   # Google Cloud
   export GOOGLE_CLOUD_PROJECT="selso-ai"
   ```

4. **Run Development Server**
   ```bash
   npm start
   # or
   node index.js
   ```

### Local Ports
- **Development Server**: `http://localhost:8004`
- **Webhook URL**: `http://localhost:8004/webhook`

### Docker Development
```bash
# Build image
docker build -t messaging-gateway:latest .

# Run container
docker run -p 8004:8004 messaging-gateway:latest
```

## 🚀 Deployment

### Production Environment
- **Platform**: Google Cloud Run
- **Region**: asia-southeast1
- **Service URL**: `https://messaging-gateway-72876957855.asia-southeast1.run.app`
- **Container Registry**: Artifact Registry

### Environment Variables (Production)
```bash
# WhatsApp Configuration
WA_PHONE_NUMBER_ID=754314587769091
WA_ACCESS_TOKEN=EAAVmiyXiwYABPbpZAaeHikOJqNfvFn9tBpVPeXhnKI8FYxRpMRBT5Mq6IcIG23KpUB7isoZAkzadYTHFjDENdwyezWs0S1ZBBa6dKlNQCS94qQkm1tYr6sZAkAPY9Dd9yhxFqK4eRF5gB4syq0J3jFd2ayJG81728wESFoMLFeDLpbMZAo0kDBZBKZC8gCqcgcUpvtzJl68zcAwKX9AsbZBnQZBO7Pj5kHZAnNWWeJujYILEgZD
VERIFY_TOKEN=mysecret-selso-token

# Messenger Configuration
MESSENGER_ACCESS_TOKEN=EAAVmiyXiwYABPQvUwxQO44rpMPxwJLi0kAqWMayr8dgQqoCjdEBCYaYvhQJlG12v2oMjPe7BnGGbggqYdTZCYBtZAEtlFit8fsYbIxGN28FQhE6q8FIMzA49QfTbPcCl5qx8tIl8xdfaZARWJ46twQYFZAW1kHayNDhYS9kpIw8DvFi3scAs3LVowfKz4bUghu5tKwZDZD
MESSENGER_VERIFY_TOKEN=mysecret-selso-token-messenger
```

### Deployment Commands
```bash
# Build and push image
gcloud builds submit --tag asia-southeast1-docker.pkg.dev/selso-ai/selso/messaging-gateway:latest .

# Deploy to Cloud Run
gcloud run deploy messaging-gateway \
  --image=asia-southeast1-docker.pkg.dev/selso-ai/selso/messaging-gateway:latest \
  --region=asia-southeast1 \
  --platform=managed \
  --allow-unauthenticated \
  --port=8004 \
  --set-env-vars WA_ACCESS_TOKEN=your_whatsapp_token,WA_PHONE_NUMBER_ID=754314587769091,VERIFY_TOKEN=mysecret-selso-token,MESSENGER_ACCESS_TOKEN=your_messenger_token,MESSENGER_VERIFY_TOKEN=mysecret-selso-token-messenger
```

## 🧪 Testing

### Test Credentials
```json
{
  "test_webhook": {
    "url": "https://messaging-gateway-72876957855.asia-southeast1.run.app/webhook",
    "verify_token": "mysecret-selso-token",
    "test_message": {
      "entry": [{
        "changes": [{
          "value": {
            "messages": [{
              "from": "8801988005005",
              "text": {
                "body": "Test message"
              }
            }]
          }
        }]
      }]
    }
  }
}
```

### Test Cases

#### 1. Webhook Verification Test
```bash
curl -X GET "https://messaging-gateway-72876957855.asia-southeast1.run.app/webhook?hub.mode=subscribe&hub.verify_token=mysecret-selso-token&hub.challenge=test123"

# Expected: 200 OK with "test123"
```

#### 2. Message Processing Test
```bash
curl -X POST https://messaging-gateway-72876957855.asia-southeast1.run.app/webhook \
  -H "Content-Type: application/json" \
  -d '{
    "entry": [{
      "changes": [{
        "value": {
          "messages": [{
            "from": "8801988005005",
            "text": {
              "body": "Test message for integration"
            }
          }]
        }
      }]
    }]
  }'

# Expected: 200 OK with "OK"
```

#### 3. Invalid Token Test
```bash
curl -X GET "https://messaging-gateway-72876957855.asia-southeast1.run.app/webhook?hub.mode=subscribe&hub.verify_token=wrong-token&hub.challenge=test123"

# Expected: 403 Forbidden
```

### Running Tests Locally
```bash
# Test webhook verification
curl -X GET "http://localhost:8004/webhook?hub.mode=subscribe&hub.verify_token=mysecret-selso-token&hub.challenge=test123"

# Test message processing
curl -X POST http://localhost:8004/webhook \
  -H "Content-Type: application/json" \
  -d '{"entry":[{"changes":[{"value":{"messages":[{"from":"8801988005005","text":{"body":"Local test"}}]}}]}]}'
```

## 🔒 Security

### Security Features
- **Environment Variables**: Sensitive data stored in environment variables
- **Webhook Verification**: Token-based verification for WhatsApp webhooks
- **Input Validation**: JSON payload validation
- **Error Handling**: Graceful error handling without exposing internals

### Security Headers
- Content-Type validation
- Request size limits
- Error message sanitization

### Best Practices
- Use HTTPS in production
- Rotate access tokens regularly
- Monitor webhook access logs
- Implement rate limiting (future enhancement)

## 📊 Monitoring & Logging

### Cloud Logging
- Automatic log collection via Cloud Run
- Structured logging for better analysis
- Error tracking and alerting

### Health Checks
- Automatic health monitoring by Cloud Run
- Webhook endpoint availability
- Pub/Sub connectivity checks

### Metrics
- Request/response times
- Error rates
- Message processing rates
- Pub/Sub publishing success rates

### Log Examples
```javascript
console.log('Received a message from WhatsApp:', JSON.stringify(req.body, null, 2));
console.log(`Message ${messageId} published to topic ${topicName}.`);
console.error('Failed to send message:', error);
```

## 📚 Git Repository & Version Control

### Repository Information
- **Repository URL**: Part of main selso repository
- **Branch Strategy**: `main` branch for production
- **Access**: Private repository with team access
- **Documentation**: Comprehensive engineering and product documentation included

### Repository Structure
```
messaging-gateway/
├── index.js                 # Main application file
├── package.json            # Node.js dependencies
├── package-lock.json       # Dependency lock file
├── Dockerfile              # Container configuration
├── ENGINEERING_DOCUMENTATION.md  # Technical documentation
├── PRODUCT_DOCUMENTATION.md      # Product documentation
└── node_modules/           # Dependencies (not in repo)
```

### Development Workflow
1. **Feature Development**: Create feature branches from `main`
2. **Code Review**: Submit pull requests for review
3. **Testing**: Manual testing of webhook endpoints
4. **Deployment**: Manual deployment to Cloud Run

## 🔧 Troubleshooting

### Common Issues

#### 1. WhatsApp API Errors
```bash
# Check access token validity
curl -X GET "https://graph.facebook.com/v22.0/754314587769091?access_token=YOUR_TOKEN"

# Verify phone number ID
curl -X GET "https://graph.facebook.com/v22.0/754314587769091?access_token=YOUR_TOKEN"
```

#### 2. Pub/Sub Connection Issues
```bash
# Check Pub/Sub topic exists
gcloud pubsub topics list

# Verify topic permissions
gcloud pubsub topics get-iam-policy message.incoming
```

#### 3. Webhook Verification Issues
```bash
# Test webhook verification
curl -X GET "https://messaging-gateway-72876957855.asia-southeast1.run.app/webhook?hub.mode=subscribe&hub.verify_token=mysecret-selso-token&hub.challenge=test123"

# Check webhook configuration in Meta Developer Console
```

#### 4. Deployment Issues
```bash
# Check Cloud Run logs
gcloud run services logs read messaging-gateway --region=asia-southeast1

# Verify service status
gcloud run services describe messaging-gateway --region=asia-southeast1
```

### Debug Commands
```bash
# Check environment variables
echo $WA_ACCESS_TOKEN
echo $WA_PHONE_NUMBER_ID
echo $VERIFY_TOKEN

# Test local server
curl -X GET "http://localhost:8004/webhook?hub.mode=subscribe&hub.verify_token=mysecret-selso-token&hub.challenge=test123"

# Check Pub/Sub connectivity
gcloud pubsub topics publish message.incoming --message="test"
```

### Log Locations
- **Local**: Console output
- **Production**: Cloud Logging
- **Docker**: Container logs

## 📞 Support & Contacts

### Engineering Team
- **Backend Lead**: [Contact Info]
- **DevOps**: [Contact Info]
- **Integration Specialist**: [Contact Info]

### Emergency Contacts
- **On-call Engineer**: [Contact Info]
- **System Administrator**: [Contact Info]

---

**Last Updated**: August 23, 2025  
**Version**: 1.0.0  
**Document Maintainer**: Engineering Team
