import dotenv from 'dotenv';

dotenv.config({ quiet: true });

const requiredEnvironmentVariables = [
   "GROQ_AI_API_KEY",
   "GROQ_AI_MODEL_NAME",
] as const;


export function validateEnvironment(): void {
   const missingVariables = requiredEnvironmentVariables.filter((key) => {
      const value = process.env[key];

      return !value || value.trim().length === 0;
   });

   if (missingVariables.length === 0) {
      console.log(`${requiredEnvironmentVariables.length} variables loaded successfully`);
      return;
   }

   console.error(
      `${
         missingVariables.length
            ? `Missing required environment variables:\n${missingVariables
                 .map((key) => `- ${key}`)
                 .join("\n")}`
            : ""
      }`,
   );

   process.exit(1);
}

function getRequiredEnv(key: string): string {
   return process.env[key]!;
}

const GROQ_AI_API_KEY: string = getRequiredEnv("GROQ_AI_API_KEY")
const GROQ_AI_MODEL_NAME: string = getRequiredEnv("GROQ_AI_MODEL_NAME")

export {
    GROQ_AI_API_KEY,
    GROQ_AI_MODEL_NAME
}