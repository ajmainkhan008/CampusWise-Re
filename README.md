# CampusWise — Smart Campus Assistant

CampusWise is a web-based smart campus assistant designed for Daffodil International University (DIU). It brings student-facing campus information and administrative tools together in one platform.

## Main Features

### Student features
- Student registration and login using student ID and password.
- JWT-based authentication.
- Student dashboard.
- Student profile viewing and editing, including profile photo and password changes.
- Class routine viewing.
- University event browsing.
- Internship browsing and internship details.
- CampusWise chatbot for university information.
- Chatbot support for uploaded PDF knowledge sources.
- Bengali, Banglish, and English interaction.
- Optional voice input and text-to-speech features.

### Administrator features
- Admin dashboard with platform statistics.
- Internship management.
- Event management and publishing.
- Class routine management.
- PDF document management for chatbot knowledge.
- Chatbot answer feedback review.
- Unanswered-question review.
- Student account listing and deletion.
- Superuser management of administrator access requests.
- Gmail integration for internship-related email workflows, when configured.

## Technology Stack

| Area | Technology |
|---|---|
| Frontend | React 19, Vite 8, JavaScript |
| Styling | Tailwind CSS 4 |
| Routing | React Router 7 |
| HTTP requests | Axios |
| Chatbot rendering | React Markdown, Remark GFM |
| Backend | Python, Django 6, Django REST Framework |
| Authentication | Simple JWT |
| Database | PostgreSQL |
| Vector search | pgvector |
| PDF processing | pypdf |
| Embeddings | Sentence Transformers (`intfloat/multilingual-e5-small`) |
| LLM and transcription services | Groq API |
| Text-to-speech | ElevenLabs API |
| Google integration | Google APIs / Gmail OAuth |
| Scheduled tasks | APScheduler and django-apscheduler |

> Versions above describe the project files in this repository. Check `CampusWiseBackend/requirements.txt` and `CampusWiseFrontend/package.json` for the exact dependency declarations.

## Project Structure

```text
CampusWise-Re/
├── README.md
├── setup.ps1
├── CampusWiseBackend/
│   ├── config/                 # Django project settings and URL configuration
│   ├── core/                   # Users, profiles, events, internships, routines, admin APIs
│   ├── chatbot/                # Chatbot, PDF retrieval, feedback, speech features
│   ├── services/               # External service integrations
│   ├── requirements.txt
│   ├── .env.example
│   └── manage.py
└── CampusWiseFrontend/
    ├── public/
    ├── src/
    │   ├── components/
    │   ├── context/
    │   ├── pages/
    │   ├── routine/
    │   └── services/
    ├── package.json
    └── package-lock.json
```

## Requirements Before Setup

Install these system-level tools first:

1. **Python 3.11 or a compatible version** — used by the Django backend and machine-learning/embedding packages.
2. **Node.js and npm** — use a Node.js version supported by Vite 8 (Node.js 20.19+ or 22.12+).
3. **PostgreSQL** — create a database and database user for CampusWise.
4. **pgvector PostgreSQL extension** — required for chatbot vector similarity search.

The one-command setup script installs the Python and Node project packages. It does not install PostgreSQL, Node.js, Python, external API accounts, or configure database services.

## One-Command Dependency Installation (Windows)

From the repository root, run:

```powershell
powershell -ExecutionPolicy Bypass -File .\setup.ps1
```

The script:
- Creates `CampusWiseBackend\venv` if it does not exist.
- Installs Python packages from `CampusWiseBackend\requirements.txt`.
- Installs frontend packages using `npm ci` and the committed `package-lock.json`.

After setup, configure the backend environment variables and database before starting the application.

### Manual dependency installation

**Backend — PowerShell:**

```powershell
cd .\CampusWiseBackend
py -3 -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
```

**Frontend — PowerShell:**

```powershell
cd ..\CampusWiseFrontend
npm ci
```

## Backend Configuration

1. Open `CampusWiseBackend`.
2. Copy `.env.example` to `.env`.
3. Fill in the actual values. Do not commit `.env`.
4. Create the PostgreSQL database specified by `DB_NAME`.
5. Enable pgvector in that database:

```sql
CREATE EXTENSION IF NOT EXISTS vector;
```

6. Apply migrations:

```powershell
cd .\CampusWiseBackend
.\venv\Scripts\Activate.ps1
python manage.py migrate
```

7. Create an administrator/superuser if needed:

```powershell
python manage.py createsuperuser
```

### Environment variables

| Variable | Purpose |
|---|---|
| `SECRET_KEY` | Django secret key |
| `DB_NAME` | PostgreSQL database name |
| `DB_USER` | PostgreSQL username |
| `DB_PASSWORD` | PostgreSQL password |
| `DB_HOST` | PostgreSQL host, usually `localhost` for local development |
| `DB_PORT` | PostgreSQL port, usually `5432` |
| `ADMIN_REGISTRATION_CODE` | Optional code used by the admin registration workflow |
| `GROQ_API_KEY` | Groq API access for chatbot and speech transcription |
| `ELEVENLABS_API_KEY` | ElevenLabs API access for text-to-speech |
| `ELEVENLABS_VOICE_ID` | ElevenLabs voice identifier |

Some optional integrations require additional credentials/files:
- **Gmail integration:** Google OAuth client credentials and the generated Gmail token file, stored in the backend's expected `internship_scrap` directory. Do not commit these files.
- **External AI services:** Valid API keys and enabled account access are required. Installing Python packages alone does not provide API access.

## Run the Application

Open two PowerShell terminals from the repository root.

### Terminal 1 — Backend

```powershell
cd .\CampusWiseBackend
.\venv\Scripts\Activate.ps1
python manage.py runserver
```

The Django development server normally runs at:

`http://127.0.0.1:8000/`

### Terminal 2 — Frontend

```powershell
cd .\CampusWiseFrontend
npm run dev
```

Vite normally serves the frontend at:

`http://localhost:5173/`

The frontend API service should be configured to point to the backend API. The current Django CORS configuration allows the local Vite origins `http://localhost:5173` and `http://127.0.0.1:5173`.

## Frontend Scripts

Run these commands inside `CampusWiseFrontend`:

| Command | Purpose |
|---|---|
| `npm run dev` | Start the Vite development server |
| `npm run build` | Build the frontend for production |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run ESLint |

## Backend Dependencies

The backend dependency file is `CampusWiseBackend/requirements.txt`. It includes:

```text
annotated-types==0.8.0
anyio==4.16.0
asgiref==3.13.0
certifi==2026.10.23
cffi==2.1.1
charset-normalizer==3.5.2
cryptography==50.0.2
distro==1.9.0
Django==6.1.3
django-cors-headers==4.9.0
djangorestframework==3.18.3
djangorestframework_simplejwt==5.5.1
google-auth==2.62.2
google-genai==3.2.0
groq
h11==0.16.0
httpcore2==2.16.0
httpx2==2.16.0
idna==3.20
pillow==13.0.0
psycopg2-binary==2.9.13
pgvector
pypdf
sentence-transformers
pyasn1==0.6.5
pyasn1_modules==0.4.2
pycparser==3.12
pydantic==2.14.3
pydantic_core==2.50.4
PyJWT==2.15.1
python-dotenv==1.2.4
requests==2.34.2
sniffio==1.3.1
sqlparse==0.6.1
tenacity==9.1.4
truststore==0.10.5
typing-inspection==0.4.5
typing_extensions==4.16.0
urllib3==2.8.0
websockets==17.4
APScheduler
django-apscheduler
google-api-python-client
google-auth-oauthlib
openpyxl
```

Some entries are transitive dependencies. The additional packages at the bottom are included because project modules import them directly (scheduler, Gmail OAuth/API, and Excel routine parsing).

## Frontend Dependencies

Declared in `CampusWiseFrontend/package.json`.

**Runtime dependencies**
- `@tailwindcss/vite`
- `axios`
- `react`
- `react-dom`
- `react-markdown`
- `react-router-dom`
- `remark-gfm`
- `tailwindcss`

**Development dependencies**
- `@eslint/js`
- `@tailwindcss/typography`
- `@types/react`
- `@types/react-dom`
- `@vitejs/plugin-react`
- `eslint`
- `eslint-plugin-react-hooks`
- `eslint-plugin-react-refresh`
- `globals`
- `vite`

Use `npm ci` to install the exact dependency tree recorded in `package-lock.json`.

## 🚀 Quick Setup (One Command)

CampusWise provides an automated setup script that installs all required backend and frontend dependencies.

### Prerequisites

Make sure you have these installed:
- Python
- Node.js and npm
- PostgreSQL

### Install All Dependencies

1. Clone the repository:

   ```bash
   git clone YOUR_REPOSITORY_URL
   ```

2. Open PowerShell in the project root directory.

3. Run this single command:

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\setup.ps1
   ```

The setup script automatically:

- Creates a Python virtual environment.
- Installs all Python backend dependencies from `requirements.txt`.
- Installs all frontend dependencies using `npm ci`.

**You do not need to install the Python or npm packages manually.**

### After Installation

Configure your backend `.env` file with your database credentials and required API keys before starting the application.

Also make sure PostgreSQL and the required pgvector extension are installed and configured.

IMPORTANT: The command installs project dependencies, not the entire development environment. Python, Node.js, PostgreSQL, database configuration, and API credentials still need to be set up separately.

## Important Notes

- This is a development setup guide. Before deployment, configure production `DEBUG`, `ALLOWED_HOSTS`, CORS, HTTPS, static/media serving, secrets, and database security appropriately.
- Never commit `.env`, API keys, Google OAuth credentials, Gmail tokens, database passwords, or private student information.
- Do not commit local virtual environments, `node_modules`, build output, Python cache files, or local database dumps.
- The backend currently uses PostgreSQL settings. A SQLite file in a downloaded archive does not replace the PostgreSQL configuration.
- The chatbot's first embedding-model use may download the `intfloat/multilingual-e5-small` model, which can take additional time and disk space.
