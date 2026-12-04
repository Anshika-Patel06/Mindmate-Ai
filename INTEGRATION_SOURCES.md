# Integration sources and verified choices

Official Gemini API setup documentation was read at https://aistudio.google.com/docs/get-started on December 4, 2026. It requires a Google API key for direct-provider requests. This website instead uses the managed project proxy, so a direct key was not required.

Official Google Search grounding documentation was read at https://aistudio.google.com/docs/google-search. It describes current-information grounding and actual URL citation annotations. The website uses the managed proxy's documented `web_search` shape, not the direct Google `google_search` Interactions shape.

The project live model catalog advertised `gemini-3.5-flash-lite` as its fast, low-cost default Gemini option and advertised a built-in `web_search` tool. One small live call using `tools: [{type: "web_search", web_search_tool_conf: {max_uses: 3, search_context_size: "low"}}]` returned a genuine answer and `utctime.net` URL citation metadata. The response is saved in `live-ai-search-response.json`. No repeated live AI benchmark was run.

Managed MySQL, secure Manus OAuth, service API credentials and runtime hosting were supplied by the initialized project. These are alternatives to the brief's preferred Firebase/Vercel stack, chosen to avoid unnecessary credential setup and provide a working integrated product.

Browser speech recognition and speech synthesis are native browser capabilities. Their availability and permissions are handled at runtime; browser audio input/output was not end-to-end tested here. Managed Heartbeat callbacks use the project's authenticated scheduler contract, not an in-process timer, for published backend execution.
