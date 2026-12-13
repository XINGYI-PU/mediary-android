import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'./e2e',timeout:150000,workers:1,use:{baseURL:'http://127.0.0.1:8082',channel:'msedge',headless:true,locale:'zh-CN',viewport:{width:440,height:900},trace:'retain-on-failure'},outputDir:'artifacts/e2e',reporter:'list'});
