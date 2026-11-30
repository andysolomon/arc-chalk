# Paper design document

Chalk's design document is a Paper file. Paper keeps its files in its own cloud and not on disk, so this page holds the link in place of a copy or a symlink.

- File name: "Witty sand"
- Link: https://app.paper.design/file/01M8J50W3YZVVGWBXM9FK983K4

If the design moves to another Paper file, change the name and the link here. Nothing else in the repo repeats them.

## Open it

Open the link in the Paper app or in a browser signed in to the Paper account that owns the file.

## Read it from an agent

Paper Desktop serves an MCP server at `http://127.0.0.1:29979/mcp` while the app is running.

1. Call `get_guide` with the topic `paper-mcp-instructions`, as the server asks before any other tool.
2. Call `open_file` with the link above.
3. Call `get_basic_info` to list the file's pages and artboards, then `get_screenshot` or `get_jsx` on the node you need.

Paper's free plan caps MCP calls each week. When the cap is reached the server answers "Weekly MCP limit reached" until it resets. Until then, an agent can read and render the art boards through canvas-mcp: see "Using canvas-mcp" in [the art board kit](paper-chrome-overhaul/README.md).
