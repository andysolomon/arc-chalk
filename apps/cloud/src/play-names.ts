import type { Env } from "./env";
import type { PlayNameBody } from "./requests";

/**
 * Names the routes on a Play with a small model on Workers AI (ADR 0105).
 * Chalk reads the set and the stock concepts itself, so the model is asked
 * for one thing: what a coach calls these routes together.
 */

/** A name costs about 4 of the 10,000 neurons Cloudflare gives away each day. */
const MODEL = "@cf/google/gemma-4-26b-a4b-it";

const INSTRUCTIONS = `You name football plays for a coach. He tells you what each man does. Answer with the name coaches use for those routes or that run.

Rules:
- Answer with the name only: one to three words, in Title Case, with no punctuation.
- Read the men on each side of the ball together. Leave out a back's flat unless it is part of the combination.
- When the combination has a common name, use it. Common names include Mesh, Smash, Flood, Levels, Dagger, Four Verticals, Slant Flat, Curl Flat, Stick, Drive, Spacing, Scissors, Post Wheel, Y Cross, Hitches, Inside Zone, Outside Zone, Power and Counter.
- When it has none, name it after its one or two main routes, such as Post Dig.
- Leave out the formation, the players' letters and the word "play".

Examples:
X (left): slant; H (left): flat; Y (right): flat; Z (right): slant
Slant Flat

X (left): 6-yard curl; H (left): 12-yard corner; Y (right): 12-yard corner; Z (right): 6-yard curl
Smash

F (right): flat; Y (right): 12-yard out; Z (right): go
Flood`;

const MAX_WORDS = 4;
const MAX_LENGTH = 32;

/**
 * The name in a model's answer, or null when there is none to use. A model
 * asked for a name can still send a sentence, its reasoning or the set back.
 */
export function ideaIn(
  answer: string | null | undefined,
  look: string | undefined,
): string | null {
  const line = (answer ?? "").trim().split("\n")[0] ?? "";
  const name = line
    .split(/\s+[\u2014\u2013-]\s+/)[0]!
    .replace(/^name:\s*/i, "")
    .replace(/^[\s"'*_`]+|[\s"'*_`.!]+$/g, "")
    .replace(/\s+(concept|play)$/i, "");
  if (
    name.length > MAX_LENGTH ||
    name.split(/\s+/).length > MAX_WORDS ||
    !/^[A-Z0-9][A-Za-z0-9 '&/-]*$/.test(name) ||
    name.toLowerCase() === look?.toLowerCase()
  ) {
    return null;
  }
  return name;
}

/** What to call the Play, or null when no model could say. */
export async function nameIdea(
  ai: Env["AI"],
  { unit, look, jobs }: PlayNameBody,
): Promise<string | null> {
  if (ai === undefined) return null;
  try {
    const answer = await ai.run(MODEL, {
      messages: [
        { role: "system", content: INSTRUCTIONS },
        {
          role: "user",
          content: `${unit}${look === undefined ? "" : `, in ${look}`}\n${jobs.join("; ")}`,
        },
      ],
      chat_template_kwargs: { enable_thinking: false },
      max_completion_tokens: 24,
      temperature: 0.2,
    });
    return ideaIn(answer.choices[0]?.message.content, look);
  } catch (error) {
    // The Play keeps the name Chalk read off it, so the Coach is told nothing.
    console.error("The model could not name a Play.", error);
    return null;
  }
}
