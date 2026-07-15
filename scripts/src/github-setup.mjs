import { ReplitConnectors } from "@replit/connectors-sdk";

const connectors = new ReplitConnectors();

// Get authenticated user
const userRes = await connectors.proxy("github", "/user", { method: "GET" });
const user = await userRes.json();
console.log("USERNAME:" + user.login);

// Create a new repo
const repoName = "deal-config-engine";
const createRes = await connectors.proxy("github", "/user/repos", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    name: repoName,
    description: "Real Estate Limited-Equity Co-op Syndication Deal Configuration Engine",
    private: false,
    auto_init: false,
  }),
});
const repo = await createRes.json();
if (repo.clone_url) {
  console.log("REPO_URL:" + repo.clone_url);
  console.log("REPO_HTML:" + repo.html_url);
} else if (repo.errors || repo.message) {
  // Repo may already exist
  console.log("REPO_ERROR:" + JSON.stringify(repo.message || repo.errors));
  // Try to get existing repo
  const existRes = await connectors.proxy("github", `/repos/${user.login}/${repoName}`, { method: "GET" });
  const exist = await existRes.json();
  if (exist.clone_url) {
    console.log("REPO_URL:" + exist.clone_url);
    console.log("REPO_HTML:" + exist.html_url);
  }
}
