# Snackshot: remaining tasks for 2 people

Steps 1 to 5 are done (backend auth + recipes, React skeleton).
The work is split **by feature**: each Sarahuilds their features from end to end,
backend route + React page + tests. That way you both do frontend and backend.

- **Nour aka -garn.felfel- (Person A): the Scan feature.** Photo, detection, scan page, history.
- **Sarah: Accounts and Recipes.** Login, recipe pages, favorites, profile, diet filter.

The API routes below are the contract between you: agree on them first, then each of you
can build on the other's routes before they exist, using fake data.

## Status (updated 2026-12-01)

Nour, Scan feature:
- [x] 1. Detection service (Claude vision, `claude-haiku-5-5`): resizing, duplicate removal, synonym table
- [ ] 2. Detection accuracy: the script works, but it has only been run on 2 photos. Needs 10 to 20 real photos in `data/fridge_photos/`
- [x] 3. Scans API: POST/GET /scans, GET /scans/{id}, /uploads
- [x] 4. Tests: non-image rejected, other user's scan returns 404, size limit, detection failure (56 backend tests pass)
- [x] 5. Bonus: diet and allergy filter. Excluded foods are shown with a dashed box, and the filter applies to past scans too
- [x] 6. `services/scanService.js`
- [x] 7. ScanPage: photo capture (`CameraCapture.jsx` is the PhotoUpload), DetectionViewer, IngredientList, Find recipes
- [x] 8. HistoryPage: thumbnail, date, items; clicking a scan reloads it in ScanPage
- [x] 9. Home page: Snap, Check, Cook cards and "Start snapping"
- [x] Extra: "Show other recipes" button on the recipes page (touches Sarah's files)
- [x] Extra: site-wide visual theme (`styles/universe.css`, `styles/scan.css`)

Sarah, Accounts and Recipes (checked against the code, not re-tested by Nour):
- [x] Auth, protected routes, navbar
- [x] Favorites API and diet filter for recipes
- [x] Recipe list and detail pages, favorites and profile pages
- [ ] Loading and error states: check each page at 375px and offline

Together:
- [ ] Integration: the API flow works (photo, items, recipes, favorite) when tested with curl. The full flow in a browser is not done yet
- [ ] Step 9 testing: needs the 10 to 20 photos from item 2 above
- [~] README: status line updated. Screenshots and demo script not done
- [ ] Code review: `feat/scans-api` and `feat/recipe-refresh` are pushed, not yet reviewed or merged

## API contract (agree on this on day 1)

| Route                                                                | Status | Owner |
| -------------------------------------------------------------------- | ------ | ----- |
| POST /auth/register, POST /auth/login, GET/PUT /users/me             | done   | B     |
| GET /recipes?ingredients=..., GET /recipes/{id} (diet filter to add) | done   | B     |
| POST /scans (photo upload) -> scan with items + boxes                | done   | NOUR  |
| GET /scans, GET /scans/{id}                                          | done   | NOUR  |
| GET /favorites, POST /favorites, DELETE /favorites/{recipe_id}       | done   | B     |
| /uploads/... (serves the photos)                                     | done   | NOUR  |

Scan response shape (A can use this as fake data on the Scan page before the backend route works):

```json
{
  "id": 1,
  "image_path": "/uploads/abc.jpg",
  "created_at": "2026-11-17T15:00:00",
  "items": [
    {
      "id": 1,
      "label": "apple",
      "confidence": 0.91,
      "box_x": 120,
      "box_y": 80,
      "box_width": 60,
      "box_height": 55
    }
  ]
}
```

## Shared code: who owns what

A few files are used by both of you. Each has one owner, so you don't edit them at the same time:

- **B owns** `frontend/src/api/client.js`, `context/AuthContext.jsx`, `components/ProtectedRoute.jsx`,
  `components/Navbar.jsx`, `App.jsx` (routes), `index.css` (global style). A asks B to add a route
  or navbar link, or adds it in a tiny separate pull request.
- **A owns** `backend/app/main.py` (static files, router registration). B adds `favorites` to it
  in their own pull request; it's one line, so conflicts are easy to fix.
- `backend/app/models/` and `schemas/` already exist for everything, so neither of you needs
  to change them much.

## Nour aka -garn.felfel-: the Scan feature (backend + frontend)

Backend

1. Detection service: Use Claude's vision API to detect any food items in images
   (no predefined list needed). Create `app/services/detection_service.py` with DetectionService,
   handle image encoding, return items with confidence and bounding boxes.
2. Test detection: `scripts/test_detection.py` on sample fridge photos, verify food detection accuracy.
3. Scans API: POST /scans (jpg/png, under 10 MB, saved in uploads/), GET /scans, GET /scans/{id}
   (404 if it belongs to someone else), serve /uploads.
4. Tests: upload rejects non-images, another user's scan returns 404.
5. Bonus: add diet filter integration (filter detected items by user's allergies/preferences).

Frontend 6. `services/scanService.js`: one function per scan route. 7. ScanPage: PhotoUpload (opens the phone camera), DetectionViewer (boxes drawn on the photo),
IngredientList (remove/add chips), "Find recipes" button that goes to /recipes?ingredients=... 8. HistoryPage: past scans with thumbnail, date and items; clicking one reloads its ingredients. 9. Home page: "Snap your fridge, find your dinner", Snap -> Check -> Cook, "Start snapping" button.

Until B's login is merged, A can test pages by pasting a token from /docs into localStorage
(`localStorage.setItem('token', '...')` in the browser console).

## Sarah: Accounts and Recipes (backend + frontend)

Frontend first (A needs it)

1. Auth: axios interceptors (add the token, logout on 401), AuthContext, ProtectedRoute,
   Navbar, routes for every page (placeholders for A's pages), working Login and Register.

Backend 2. Favorites API: GET/POST/DELETE /favorites, plus tests. 3. Diet filter: use the user's diet_preferences (vegetarian, allergies) to filter /recipes, plus tests.

Frontend 4. `services/recipeService.js` and `favoriteService.js`. 5. RecipesPage ("You have 5/7 ingredients", missing list) and RecipeDetailPage with a favorite button. 6. FavoritesPage and ProfilePage (edit username and diet preferences). 7. Global style: colors, font, logo, cards, loading spinner component that A can reuse too.

## Both, on your own pages

- Loading and error states: network error, nothing detected (A), no recipes found (B), session expired.
- Mobile-first layout: test your pages at 375px width.

## Together

- **Integration**: when A finishes /scans, B swaps the fake data for the real API and you test
  the whole flow: photo -> items -> recipes -> favorite.
- **Step 9 testing**: 10 to 20 real fridge photos, every error case, private pages blocked when logged out.
- **README + screenshots** and a **2 to 3 minute demo script**.
- **Code review**: each person reviews the other's pull requests, so you both understand all the code
  for the presentation.

## Suggested order

| Phase | Nour aka -garn.felfel- (Scan)           | Sarah (Accounts and Recipes)                   |
| ----- | --------------------------------------- | ---------------------------------------------- |
| 1     | Test YOLO alone, detection service      | Auth in React: login, register, navbar, routes |
| 2     | Scans API + tests                       | Favorites API + diet filter + tests            |
| 3     | ScanPage (fake data, then real API)     | Recipes and recipe detail pages                |
| 4     | HistoryPage, Home page                  | Favorites and profile pages, global style      |
| 5     | Integration + step 9 testing (together) | Integration + step 9 testing (together)        |
| 6     | README, demo prep                       | README, demo prep                              |

## Working together on Git

- One GitHub repo, `main` always works. Each task gets its own branch (`feat/scans-api`, `feat/login-page`)
  and a pull request the other person reviews.
- Each person works in their own files (see "Shared code" above), so merge conflicts stay rare.
  When one happens in `App.jsx` or `main.py`, it's usually just both lines kept.
- Small pull requests, merged often (every day or two), are much easier than one big one at the end.
- Write any change to an API route in the table above before changing the code.
