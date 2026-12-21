import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const registerPage = readFileSync("app/register/page.tsx", "utf8");
assert.match(registerPage, /FreeAccountRegisterForm/);
assert.match(registerPage, /auth\.freeAccount\.title/);
assert.doesNotMatch(registerPage, /RegistrationWizard/);

const workspacePage = readFileSync("app/register/workspace/page.tsx", "utf8");
assert.match(workspacePage, /RegistrationWizard/);
assert.match(workspacePage, /getCustomerAppPageDictionary/);
assert.match(workspacePage, /splits: \["settings"\]/);

const form = readFileSync("components/auth/FreeAccountRegisterForm.tsx", "utf8");
assert.match(form, /buildClientAuthCallbackRedirectUrl\("\/app"\)/);
assert.match(form, /resolvePostRegistrationContinueHref\("\/app"/);
assert.doesNotMatch(form, /companyName/);
assert.doesNotMatch(form, /isBusinessEmail/);
assert.doesNotMatch(form, /register-workspace/);

const personal = readFileSync("components/app/bootstrap/AppPersonalWorkspaceSurface.tsx", "utf8");
assert.match(personal, /href="\/register\/workspace"/);
assert.match(personal, /href="\/app\/profile"/);
assert.match(personal, /dispatchOpenKompis\(`\$\{labels\.askKompis\}: \$\{labels\.title\}`\)/);
assert.doesNotMatch(personal, /dispatchOpenKompis\(\)/);

const freeWelcome = readFileSync("components/app/bootstrap/AppFreeAccountWelcome.tsx", "utf8");
assert.match(freeWelcome, /dispatchOpenKompis\(`\$\{labels\.askKompis\}: \$\{labels\.title\}`\)/);
assert.doesNotMatch(freeWelcome, /dispatchOpenKompis\(\)/);

const authEn = readFileSync("locales/en/auth.json", "utf8");
assert.match(authEn, /"freeAccount"/);
assert.doesNotMatch(readFileSync("app/register/page.tsx", "utf8"), /companyName/);

console.log("free-account-registration.contract.test.ts: ok");
