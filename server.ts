import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_ID = 'MiniMaxAI/MiniMax-H3';

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/studio/capabilities', (_req, res) => {
    const hfToken = process.env.HF_TOKEN;
    const geminiKey = process.env.GEMINI_API_KEY;
    res.json({
      modelId: MODEL_ID,
      hfConfigured: Boolean(hfToken && hfToken !== 'MY_HF_TOKEN'),
      geminiConfigured: Boolean(geminiKey && geminiKey !== 'MY_GEMINI_API_KEY'),
      supportedAspectRatios: ['21:9', '16:9', '4:3', '1:1', '3:4', '9:16'],
      fps: 24,
      minDuration: 4,
      maxDuration: 15,
    });
  });

  app.post('/api/prompt/enhance', async (req, res) => {
    const { prompt, workflow, cameraMotion, nativeAudio } = req.body ?? {};
    if (typeof prompt !== 'string' || prompt.trim().length < 2) {
      res.status(400).json({ error: 'Please enter an initial scene idea before enhancing.' });
      return;
    }

    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured in Settings > Secrets. Add GEMINI_API_KEY to use Director Prompt Enhance.',
      });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'You are a senior cinematographer and sound designer writing production prompts for MiniMax-H3 (33B DiT video-audio model, 24fps, up to 15s, 32kHz stereo audio). Expand the user scene idea into crisp, concrete film direction: lens choice, lighting, physical motion, surface textures, and synchronized stereo soundscape. Keep the enhanced visual prompt under 500 characters and avoid buzzwords like 8K hyperrealistic.',
        input: `Scene idea: ${prompt.trim()}\nWorkflow: ${workflow || 't2va'}\nCamera movement: ${cameraMotion || 'slow-dolly-in'}\nGenerate 32kHz audio: ${nativeAudio !== false ? 'yes' : 'no'}`,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              enhancedPrompt: {
                type: 'string',
                description: 'Refined cinematic prompt with lens, lighting, motion, and subject detail.',
              },
              audioCue: {
                type: 'string',
                description: 'Concrete 32kHz stereo foley, ambience, or dialogue description.',
              },
              suggestedNegative: {
                type: 'string',
                description: 'Brief negative prompt avoiding flicker or artifacts.',
              },
            },
            required: ['enhancedPrompt', 'audioCue', 'suggestedNegative'],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'Prompt enhancement returned an empty response.' });
        return;
      }

      const parsed = JSON.parse(raw);
      res.json(parsed);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to enhance prompt.';
      const status = message.includes('403') ? 403 : message.includes('429') ? 429 : 500;
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/storyboard/generate', async (req, res) => {
    const { concept, aspectRatio } = req.body ?? {};
    if (typeof concept !== 'string' || concept.trim().length < 4) {
      res.status(400).json({ error: 'Please describe your film treatment or concept (at least 4 characters).' });
      return;
    }

    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured in Settings > Secrets. Add GEMINI_API_KEY to generate a shot breakdown.',
      });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'You are a film director breaking a treatment into a 4-shot continuous sequence for MiniMax-H3 (4-15s per shot, 24fps, synchronized 32kHz stereo audio). Return exact shot fields ready for video generation.',
        input: `Film treatment: ${concept.trim()}\nTarget aspect ratio: ${aspectRatio || '16:9'}`,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              shots: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    shotSize: { type: 'string' },
                    cameraMotion: {
                      type: 'string',
                      enum: [
                        'static-tripod',
                        'slow-dolly-in',
                        'dolly-out',
                        'pan-left',
                        'pan-right',
                        'orbit-arc',
                        'crane-rise',
                        'handheld-35mm',
                      ],
                    },
                    duration: { type: 'integer' },
                    visualPrompt: { type: 'string' },
                    audioCue: { type: 'string' },
                  },
                  required: ['title', 'shotSize', 'cameraMotion', 'duration', 'visualPrompt', 'audioCue'],
                },
              },
            },
            required: ['shots'],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'Storyboard generation returned an empty response.' });
        return;
      }

      const parsed = JSON.parse(raw);
      res.json(parsed);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to generate storyboard.';
      const status = message.includes('403') ? 403 : message.includes('429') ? 429 : 500;
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/generate/video', async (req, res) => {
    const payload = req.body;
    if (!payload || typeof payload !== 'object') {
      res.status(400).json({ error: 'Invalid generation payload.' });
      return;
    }

    const hfToken = process.env.HF_TOKEN;
    if (!hfToken || hfToken === 'MY_HF_TOKEN') {
      res.json({
        mode: 'studio-renderer',
        hfConfigured: false,
        payload,
      });
      return;
    }

    try {
      // Check whether Hugging Face lists an active serverless inference provider for MiniMaxAI/MiniMax-H3
      const metaRes = await fetch(
        `https://huggingface.co/api/models/${MODEL_ID}?expand[]=inferenceProviderMapping`,
        { headers: { Authorization: `Bearer ${hfToken}` } },
      );

      let providerUrl: string | null = null;
      if (metaRes.ok) {
        const metaJson = (await metaRes.json()) as {
          inferenceProviderMapping?: Record<string, { status?: string; providerId?: string }>;
        };
        const mapping = metaJson.inferenceProviderMapping;
        if (mapping && typeof mapping === 'object') {
          const liveEntry = Object.entries(mapping).find(([, v]) => v?.status === 'live');
          if (liveEntry) {
            const [providerName, info] = liveEntry;
            const targetId = info?.providerId || MODEL_ID;
            providerUrl = `https://router.huggingface.co/${providerName}/models/${targetId}`;
          }
        }
      }

      if (!providerUrl) {
        res.json({
          mode: 'studio-renderer',
          hfConfigured: true,
          providerSupported: false,
          note: 'No serverless HF provider active for MiniMaxAI/MiniMax-H3; rendered in 24 fps Studio Storyboard Renderer.',
          payload,
        });
        return;
      }

      const hfResponse = await fetch(providerUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${hfToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          inputs: payload.prompt,
          parameters: {
            duration: payload.duration,
            fps: payload.fps,
            width: payload.width,
            height: payload.height,
            guidance_scale: payload.guidance_scale,
            num_inference_steps: payload.num_inference_steps,
            seed: payload.seed,
            negative_prompt: payload.negative_prompt,
          },
        }),
      });

      if (!hfResponse.ok) {
        // Fall back cleanly when a serverless provider rejects open-weights video models (e.g. 400/404)
        if (hfResponse.status === 400 || hfResponse.status === 404 || hfResponse.status === 422) {
          res.json({
            mode: 'studio-renderer',
            hfConfigured: true,
            providerSupported: false,
            payload,
          });
          return;
        }
        const errText = await hfResponse.text();
        res.status(hfResponse.status).json({
          error: `Hugging Face Inference returned ${hfResponse.status}: ${errText.slice(0, 280)}`,
        });
        return;
      }

      const contentType = hfResponse.headers.get('content-type') || 'video/mp4';
      if (contentType.includes('application/json')) {
        const json = await hfResponse.json();
        res.json({
          mode: 'hf-inference',
          hfConfigured: true,
          result: json,
        });
        return;
      }

      const buffer = Buffer.from(await hfResponse.arrayBuffer());
      const base64 = buffer.toString('base64');
      res.json({
        mode: 'hf-inference',
        hfConfigured: true,
        videoDataUrl: `data:${contentType};base64,${base64}`,
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Hugging Face inference request failed.';
      res.status(502).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kino H3 server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
