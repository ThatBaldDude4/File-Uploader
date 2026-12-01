# About

File Uploader is Web Application for storing and sharing
files and folders. This project was built to demonstrate
and practice full stack development skills, with a primary
focus on Backend concepts.

# Built With
- Javascript with Node.Js and Express.js
- EJS for templating
- Prisma with Postgresql for DB
- Supabase for file storage
- Passport.js for Authentication
- Express-Session for persistent sessions
- Express-Validator for from validation

---

# Getting Started
Visit this LIVE DEMO to view the project.

Primary actions are as followed:
- Signup/Logging in (required to use app)
- Upload files directly
- Create folders to organize files
- Upload files into folders
- Ability to delete files & Folders
- Ability to generate a share link for other users to view your folders

## Prerequisites
- Node.js
- Express.js
- Prisma
- Supabase
- Postgresql DB

## Installation
1. Make sure you meet all prerequisites
2. Clone repo
3. Create .env following [ENV SETUP](### Environment Variable Setup) setup
4. Run ```node app.js``` to run locally

### Environment Variable Setup
This application requires a few specific environment variables.
These are required in order to run the app. The variables are as followed:

- PORT="whatever port you want"
- DATABASE_URL="your postgresql db url"
- SESSION_SECRET="your session secret variable"
- SUPABASE_URL="supabase url"
- SUPABASE_SECRET_KEY="Key for supabase"

---

# Usage
Ability to store and access files remotely and 
persistently. Essentially a heavily trimmed down
version of Google Drive. 

# Roadmap
- [] UI styling
- [] Format dates
- [] CSRF protection
- [] Automated testing
- [x] Readme.md

# Contributing
Being as this is a learning project contributions aren't needed, however if you
want to help (either by sharing knowledge or fixing any critical vulnerabilities im unaware of)
then do the following: 

1. Clone repo and setup local environment
2. Make changes and commit (with message explaining change)
3. Make Pull request

Any advice or suggestions is greatly appreciated.

# Contact
Taylor Vannattan IV
Email: taylorv0004@gmail.com
Github: thatBaldDude4