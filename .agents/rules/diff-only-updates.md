---
trigger: always_on
---

# Diff-Only Updates

When modifying existing files, NEVER rewrite the entire file unless explicitly asked.
Output only the modified functions, classes, or blocks.
Use `// ... existing code ...` to represent parts of the file that remain unchanged. Ensure the context around the modification is clear enough to apply the patch.
