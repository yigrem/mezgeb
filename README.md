# Digital Employee Portal v2.0 — Deployment Guide

## Folder Structure
```text
portal_v2/
├── index.html          # Semantic HTML shell (Login, Dashboard, Modals)
├── css/
│   └── styles.css      # Branded stylesheet (#68BF70, #FAA24B, #FFFFFF, Times New Roman, Light/Dark)
├── js/
│   ├── config.js       # Schemas, default settings & preview seed data
│   ├── api.js          # Apps Script POST transport layer
│   └── app.js          # Application controller & views
└── backend/
    └── Code.gs         # Google Apps Script backend (21 tables)
```

## Step 1: Update Apps Script Backend
1. Open your Google Sheet: https://docs.google.com/spreadsheets/d/1wzSdNSgWP1jsUfyX77mTV35RoVaVynyV3VH1Q7WtZP0/edit
2. Go to **Extensions → Apps Script**.
3. Replace `Code.gs` with **`backend/Code.gs`** and save.
4. *(Optional)* Run **`bootstrapAdminUser()`** once to create an initial Admin login (`EMP-0001` / `Eeu@12345`, must change password on first login).
5. Click **Deploy → Manage deployments → Edit → New version → Deploy** (or **New deployment → Web app**).
6. Copy the **Web app URL**.

## Step 2: Deploy Frontend to GitHub Pages
1. Upload `index.html`, the **`css/`** folder, and the **`js/`** folder to the **root** of your GitHub repository (preserve the folder structure!).
2. *(Optional)* Paste your Web App URL into `DEFAULT_APPS_SCRIPT_URL` inside `js/config.js` before pushing so users connect automatically.
3. In GitHub **Settings → Pages**, set Branch to **`main`** and folder to **`/ (root)`**, then click **Save**.
4. Open your live GitHub Pages URL and sign in (or click **Enter Preview Mode**).
