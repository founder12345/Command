# ChatGPT plan access on Windows

Command uses the official local Sign in with ChatGPT DevKit. The installed Windows copy has the runtime. For a fresh source checkout install Node 24, Git and npm, run npm ci in Command, then run these PowerShell commands from that folder.

```powershell
git clone https://github.com/openai/sign-in-with-chatgpt-devkit.git .command-private/siwc
Push-Location .command-private/siwc
git checkout 0a36fefeb913055c8c7a1a29b63d82b96b2e841a
npm ci --workspace @siwc/local --ignore-scripts
npm audit fix --workspace @siwc/local --ignore-scripts
node ../../node_modules/typescript/bin/tsc -p packages/local/tsconfig.json --typeRoots ../../node_modules/@types
Pop-Location
```

Review the DevKit noncommercial license. Use npm run build and npm start. In Intelligence open ChatGPT, sign in, and approve sharing your plan. Only explicitly submitted requests use the plan. Chat history, voice, local actions and calendar data are not automatically shared. The local server requires the exact GPT-6.2 Sol Instant listing. Check availability after sign-in. Usage limits and credits are managed at https://chatgpt.com/settings/usage. No API key fallback.

The encrypted OAuth connection is Windows-user scoped and independent of vault lock. Disconnect before sharing your computer or clearing the vault.
