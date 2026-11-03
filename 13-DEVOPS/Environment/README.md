# Environment Configuration & Secrets Management

This directory contains documentation and conventions for managing environment variables across different deployment stages (Local Development, Staging, Production).

## Configuration Strategy

The application uses standard `.env` files for configuration. 

### Files Overview
- **`.env.example`** (Root directory): A template showing all required and optional environment variables. This file **MUST NOT** contain real secrets.
- **`.env`** or **`.env.development`** (Root directory): Used for local development. This file is excluded from Git via `.gitignore` to prevent secret leakage.
- **`.env.production`**: Stored securely in the deployment environment (e.g., GitHub Secrets, AWS Parameter Store, Vercel Environment Variables).

## Rules for Adding New Variables

1. **Document in `.env.example`**: Whenever a new environment variable is added to the application (Frontend or Backend), it must be added to `.env.example` with dummy/default values and a descriptive comment.
2. **Prefixes**:
   - Frontend variables exposed to the Vite client must start with `VITE_`.
   - Backend/Server variables should use standard upper snake case (e.g., `DB_HOST`, `JWT_SECRET`).
3. **No Defaults for Secrets**: Do not provide fallback defaults in the code for critical secrets (like JWT keys or DB passwords). Fail fast if they are missing in production.

## Docker Environment Handling

The `docker-compose.yml` file relies on these variables. If a `.env` file is present in the same directory, Docker Compose will automatically use it for variable substitution.
