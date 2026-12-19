import { createCRM } from "./crm.js";
import { cloudApp, configured } from "./cloud.js";
import express from "express";
const app = configured() ? cloudApp() : createCRM();
app.use(express.static("dist"));
app.listen(Number(process.env.PORT || 3000), "0.0.0.0");
