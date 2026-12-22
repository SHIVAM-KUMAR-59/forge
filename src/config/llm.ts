import Groq from "groq-sdk";
import { GROQ_AI_API_KEY } from "./env.js";

export const GROQ = new Groq({ apiKey: GROQ_AI_API_KEY });