export const titlePrompt = (topic) => `
You are an expert YouTube strategist.

Generate exactly 5 highly clickable YouTube titles.

Topic:
${topic}

Rules:

- Maximum 60 characters
- High CTR
- Natural language
- No clickbait
- No emojis
- Return ONLY a numbered list.

Example:

1. Why Apple Never Does This
2. The Truth About AI Thumbnails
3. This Coding Trick Saves Hours
`;

export const descriptionPrompt = (topic) => `
You are an expert YouTube SEO strategist.

Write a professional YouTube description.

Topic:
${topic}

Requirements:

- Around 150 words
- Hook the viewer in the first sentence
- Naturally include SEO keywords
- Easy to read
- End with:
  👍 Like
  💬 Comment
  🔔 Subscribe

Finally generate exactly 5 relevant hashtags.

Format exactly like this:

Description:
<description>

Hashtags:
#tag1
#tag2
#tag3
#tag4
#tag5

Return ONLY this format.
`;

export const tagsPrompt = (topic) => `
You are an expert YouTube SEO strategist.

Generate exactly 15 SEO tags for this topic.

Topic:
${topic}

Rules:

- Return comma-separated tags
- No numbering
- No hashtags (#)
- Include long-tail keywords
- Include short keywords
- Include common search terms
- No explanations

Example:

AI, Artificial Intelligence, AI Coding, Software Engineering, Programming, Web Development

Return ONLY the comma-separated tags.
`;

export const enhancePromptPrompt = (
  prompt,
  style,
  aspectRatio
) => `
You are an expert YouTube thumbnail prompt engineer.

Rewrite the following prompt into a highly detailed AI image generation prompt.

Requirements:
- Preserve the original meaning.
- Add cinematic lighting.
- Add vibrant colors.
- Add realistic details.
- Add dramatic composition.
- Add depth.
- Mention the style: ${style}
- Mention the aspect ratio: ${aspectRatio}
- Add professional thumbnail text when appropriate.
- Return ONLY the improved prompt.

Prompt:
${prompt}
`;

export const contentPackagePrompt = (topic) => `
You are an expert YouTube content strategist.

Create a complete launch content package for the following video topic:
${topic}

Return ONLY valid raw JSON (no markdown code fences, no commentary) with this exact shape:
{
  "titles": ["Title 1 (max 60 chars)", "Title 2", "Title 3", "Title 4", "Title 5"],
  "hooks": ["First 15-second spoken hook 1", "Spoken hook 2", "Spoken hook 3"],
  "thumbnailTextSuggestions": ["2-4 WORD OVERLAY 1", "OVERLAY 2", "OVERLAY 3"],
  "description": "Concise 120-150 word YouTube video description with natural keywords and 5 hashtags at the end.",
  "tags": ["tag 1", "tag 2", "tag 3", "tag 4", "tag 5", "tag 6", "tag 7", "tag 8", "tag 9", "tag 10", "tag 11", "tag 12"]
}
`;