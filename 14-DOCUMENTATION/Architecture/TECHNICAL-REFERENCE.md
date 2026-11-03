## Ranked 1v1 Competition

The ranked 1v1 competition system is implemented as follows:

- **Match Creation:** Players create a match by specifying an opponent ID.
- **Note Upload:** Each player uploads their own notes for the match. The system enforces turn-based note uploads (player1 first, then player2).
- **Phases:** The match progresses through phases: waiting for notes → preparation → question phase → completion.
- **Answer Submission:** During the question phase, each player submits an answer to a question based on their own notes. The system stores the answer text, question text, and score.
- **Match Completion:** After both players submit answers, the match is completed and the winner is determined based on the answer scores (or other criteria as defined by the scoring policy).
- **Data Persistence:** All match data, notes, and answers are persisted in the database with appropriate ownership and access controls.
- **Leaderboard:** A ranked leaderboard is available based on match wins, answer scores, etc.

### Database Schema

New tables introduced for ranked 1v1 competition:

- `ranked_matches`: Stores match metadata, player IDs, status, timestamps, and outcome.
- `ranked_match_notes`: Stores the notes uploaded by each player for a match.
- `ranked_match_answers`: Stores the answers submitted by each player during the question phase.

### API Endpoints

- `POST /api/ranked/matches` - Create a new ranked match
- `POST /api/ranked/matches/:matchId/notes` - Upload notes for a player
- `POST /api/ranked/matches/:matchId/preparation` - Start the preparation phase
- `POST /api/ranked/matches/:matchId/question` - Start the question phase
- `POST /api/ranked/matches/:matchId/answer` - Submit an answer
- `GET /api/ranked/matches/:matchId` - Get a match by ID
- `GET /api/ranked/matches` - List matches for the authenticated user
- `GET /api/ranked/leaderboard` - Get the ranked leaderboard

### Security and Concurrency

- All endpoints require authentication.
- Players can only access their own matches and cannot access notes or answers of the opponent.
- Match state transitions are protected by validation logic to prevent invalid transitions.
- Note upload and answer submission are protected by unique constraints to prevent duplicates.
- The system uses transactions to ensure atomicity of multi-step operations.