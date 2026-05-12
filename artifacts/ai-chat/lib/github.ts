export type GithubRepo = {
  id: number;
  full_name: string;
  name: string;
  description: string | null;
  private: boolean;
  language: string | null;
  stargazers_count: number;
  updated_at: string;
  default_branch: string;
};

export type GithubContent = {
  name: string;
  path: string;
  type: "file" | "dir";
  sha: string;
  size: number;
  download_url: string | null;
  url: string;
};

export type GithubFileContent = GithubContent & {
  content: string;
  encoding: "base64";
};

const BASE = "https://api.github.com";

function headers(token: string) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
}

export async function fetchRepos(token: string): Promise<GithubRepo[]> {
  const res = await fetch(`${BASE}/user/repos?sort=updated&per_page=50`, {
    headers: headers(token),
  });
  if (!res.ok) throw new Error(`GitHub error ${res.status}`);
  return res.json() as Promise<GithubRepo[]>;
}

export async function fetchContents(
  token: string,
  owner: string,
  repo: string,
  path: string = ""
): Promise<GithubContent[]> {
  const url = path
    ? `${BASE}/repos/${owner}/${repo}/contents/${path}`
    : `${BASE}/repos/${owner}/${repo}/contents`;
  const res = await fetch(url, { headers: headers(token) });
  if (!res.ok) throw new Error(`GitHub error ${res.status}`);
  const data = await res.json();
  if (Array.isArray(data)) return data as GithubContent[];
  return [data as GithubContent];
}

export async function fetchFileContent(
  token: string,
  owner: string,
  repo: string,
  path: string
): Promise<string> {
  const res = await fetch(`${BASE}/repos/${owner}/${repo}/contents/${path}`, {
    headers: headers(token),
  });
  if (!res.ok) throw new Error(`GitHub error ${res.status}`);
  const data = (await res.json()) as GithubFileContent;
  return atob(data.content.replace(/\n/g, ""));
}

export async function updateFile(
  token: string,
  owner: string,
  repo: string,
  path: string,
  content: string,
  message: string,
  sha: string
): Promise<void> {
  const encoded = btoa(unescape(encodeURIComponent(content)));
  const res = await fetch(`${BASE}/repos/${owner}/${repo}/contents/${path}`, {
    method: "PUT",
    headers: { ...headers(token), "Content-Type": "application/json" },
    body: JSON.stringify({ message, content: encoded, sha }),
  });
  if (!res.ok) throw new Error(`GitHub error ${res.status}`);
}
