import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['server/test/ollamaChat.test.js', 'server/test/knowledgeRetrieval.test.js'],
  },
})
