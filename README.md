# Snackshot

Snap your fridge, find your dinner. Users take a photo of their fridge, the app
detects the food, and suggests recipes using what they already have.

Stack: Python FastAPI backend + React (Vite) frontend.

## Project structure

```
backend/
  app/
    main.py        FastAPI app, CORS, routers
    core/          settings (.env), database, password hashing + JWT, auth dependency
    models/        database tables: User, Scan, ScanItem, Favorite
    schemas/       Pydantic shapes of the JSON sent and received
    routers/       API routes: /auth, /users, /recipes, /scans
    services/      logic that talks to other systems (TheMealDB, Claude vision for food detection)
  tests/           pytest tests (TheMealDB is faked, so they run offline)
frontend/
  src/
    api/client.js  axios instance pointing at the backend
    pages/         one component per page
    components/    reusable pieces (navbar, cards...)
    context/       AuthContext (step 7)
    services/      one function per backend endpoint (step 7)
```

## Run the backend

```bash
cd backend
python -m venv venv
# Windows: venv\Scripts\activate    Mac/Linux: source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env               # then put a real SECRET_KEY in .env
uvicorn app.main:app --reload
```

Open http://localhost:8000/docs to try the API. Run the tests with `pytest`.

## Run the frontend

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The home page shows "Backend: ok" when both are running.

## API so far

| Method | Route | Login needed | What it does |
|---|---|---|---|
| GET | /health | no | Check the API is up |
| POST | /auth/register | no | Create an account (email, username, password) |
| POST | /auth/login | no | Get a JWT token |
| GET | /users/me | yes | Current user |
| PUT | /users/me | yes | Update username and diet preferences |
| GET | /recipes?ingredients=egg,tomato | yes | Recipes ranked by how many of your ingredients they use |
| GET | /recipes/{id} | yes | Full recipe |

To call a protected route in /docs, log in, copy the `access_token`, click
**Authorize** and paste it.

## Progress

- [x] Step 1: project setup
- [x] Step 2: backend skeleton
- [x] Step 3: database
- [x] Step 4: login and JWT
- [x] Step 5: recipe suggestions (TheMealDB)
- [ ] Step 6: fridge photo detection (Claude vision API)
- [ ] Step 7: React structure and login
- [ ] Step 8: scan, recipes, favorites, history, profile pages
- [ ] Step 9: tests and error handling
- [ ] Step 10: design, mobile, presentation
