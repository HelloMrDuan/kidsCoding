import { defineConfig } from '@playwright/test'
export default defineConfig({
 testDir:'./tests/e2e', workers:1,
 use:{baseURL:'http://127.0.0.1:3038',headless:true,launchOptions:{executablePath:'/tmp/kc-chrome-test/chrome-headless-shell-linux64/chrome-headless-shell'}},
 reporter:'line',timeout:150000,
 outputDir:'./local-reconciliation-test-results'
})
