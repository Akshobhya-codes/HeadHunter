from __future__ import annotations

import re
from datetime import datetime

# Curated skills vocabulary organized by category
SKILLS_VOCAB = {
    # Programming languages
    "python", "javascript", "typescript", "java", "c++", "c#", "go", "golang",
    "rust", "ruby", "php", "swift", "kotlin", "scala", "r", "matlab", "perl",
    "haskell", "elixir", "dart", "lua", "objective-c", "shell", "bash",
    "powershell", "sql", "html", "css",
    # Frontend frameworks/libraries
    "react", "react.js", "reactjs", "angular", "vue", "vue.js", "vuejs",
    "svelte", "next.js", "nextjs", "nuxt", "nuxt.js", "gatsby", "remix",
    "tailwind", "tailwindcss", "bootstrap", "material ui", "mui",
    # Backend frameworks
    "node.js", "nodejs", "express", "express.js", "django", "flask", "fastapi",
    "spring", "spring boot", "rails", "ruby on rails", "laravel", "asp.net",
    ".net", "gin", "fiber", "actix", "rocket",
    # Databases
    "postgresql", "postgres", "mysql", "mongodb", "redis", "elasticsearch",
    "cassandra", "dynamodb", "sqlite", "oracle", "sql server", "neo4j",
    "couchdb", "mariadb", "firestore", "supabase",
    # Cloud & Infrastructure
    "aws", "amazon web services", "gcp", "google cloud", "azure",
    "microsoft azure", "heroku", "vercel", "netlify", "digitalocean",
    "cloudflare",
    # DevOps & Tools
    "docker", "kubernetes", "k8s", "terraform", "ansible", "jenkins",
    "github actions", "gitlab ci", "circleci", "travis ci", "argocd",
    "helm", "prometheus", "grafana", "datadog", "splunk", "nginx",
    "apache", "ci/cd", "cicd",
    # Data & ML/AI
    "machine learning", "deep learning", "artificial intelligence", "ai",
    "ml", "nlp", "natural language processing", "computer vision",
    "tensorflow", "pytorch", "keras", "scikit-learn", "sklearn",
    "pandas", "numpy", "scipy", "matplotlib", "jupyter",
    "spark", "apache spark", "hadoop", "kafka", "apache kafka",
    "airflow", "apache airflow", "dbt", "snowflake", "databricks",
    "bigquery", "redshift", "tableau", "power bi", "looker",
    "hugging face", "langchain", "openai", "llm", "transformers",
    # Mobile
    "react native", "flutter", "ios", "android", "swiftui", "jetpack compose",
    "xamarin", "ionic", "cordova",
    # Version control & collaboration
    "git", "github", "gitlab", "bitbucket", "jira", "confluence",
    "trello", "asana", "notion", "slack", "linear",
    # APIs & protocols
    "rest", "restful", "graphql", "grpc", "websocket", "oauth",
    "openapi", "swagger",
    # Testing
    "jest", "pytest", "mocha", "cypress", "selenium", "playwright",
    "junit", "rspec", "unittest", "tdd", "bdd",
    # Sales & business tools
    "salesforce", "hubspot", "marketo", "zendesk", "intercom",
    "segment", "mixpanel", "amplitude", "google analytics",
    # Design
    "figma", "sketch", "adobe xd", "photoshop", "illustrator",
    # Security
    "cybersecurity", "penetration testing", "owasp", "soc 2", "gdpr",
    "encryption", "ssl", "tls",
    # Methodologies
    "agile", "scrum", "kanban", "devops", "sre", "microservices",
    "serverless", "event-driven", "domain-driven design",
}

# Degree patterns
DEGREE_PATTERNS = [
    r"\b(?:Ph\.?D\.?|Doctor(?:ate)?)\b.*?(?:in\s+)?([\w\s&,]+?)(?:\n|,|\.|$)",
    r"\b(?:M\.?S\.?|Master(?:'?s)?)\b.*?(?:in\s+)?([\w\s&,]+?)(?:\n|,|\.|$)",
    r"\b(?:M\.?B\.?A\.?)\b",
    r"\b(?:B\.?S\.?|B\.?A\.?|Bachelor(?:'?s)?)\b.*?(?:in\s+)?([\w\s&,]+?)(?:\n|,|\.|$)",
    r"\b(?:Associate(?:'?s)?)\b.*?(?:in\s+)?([\w\s&,]+?)(?:\n|,|\.|$)",
]

# Common job title patterns
TITLE_PATTERNS = [
    r"(?:^|\n)\s*(?:Senior |Junior |Lead |Staff |Principal |Chief |Head of |Director of |VP of |Vice President of )?"
    r"(?:Software|Data|Machine Learning|ML|AI|Frontend|Front-end|Backend|Back-end|Full[- ]?Stack|DevOps|Cloud|Platform|"
    r"Infrastructure|Security|Product|Project|Program|Engineering|Technical|Solutions|Sales|Marketing|Business|"
    r"Account|Customer Success|UX|UI|Design|Research|QA|Quality|Test)"
    r"(?:\s+(?:Engineer|Developer|Scientist|Analyst|Manager|Architect|Consultant|Specialist|Lead|Director|"
    r"Coordinator|Associate|Intern|Strategist|Designer|Researcher|Tester))"
    r"(?:\s+(?:I{1,3}|[123]))?",
]


def _extract_skills(text: str) -> list[str]:
    """Extract skills from text by matching against the vocabulary."""
    text_lower = text.lower()
    found = []
    # Sort by length descending to prefer longer matches (e.g., "react native" over "react")
    sorted_skills = sorted(SKILLS_VOCAB, key=len, reverse=True)

    for skill in sorted_skills:
        skill_lower = skill.lower()
        # Use word boundary matching for short skills to avoid false positives
        if len(skill_lower) <= 2:
            pattern = r"(?<![a-zA-Z])" + re.escape(skill_lower) + r"(?![a-zA-Z])"
        else:
            pattern = r"(?<![a-zA-Z-])" + re.escape(skill_lower) + r"(?![a-zA-Z-])"

        if re.search(pattern, text_lower):
            # Avoid duplicates from similar entries (e.g., "react.js" and "react")
            already = False
            for existing in found:
                if skill_lower in existing.lower() or existing.lower() in skill_lower:
                    already = True
                    break
            if not already:
                found.append(skill)

    return found


def _extract_experience_years(text: str) -> int | None:
    """Estimate years of experience from text."""
    # Look for explicit "X years of experience" patterns
    explicit = re.findall(
        r"(\d+)\+?\s*(?:years?|yrs?)\s*(?:of\s+)?(?:experience|professional|work)",
        text,
        re.IGNORECASE,
    )
    if explicit:
        return max(int(y) for y in explicit)

    # Look for date ranges in work history (e.g., "2018 - 2023", "2018-Present")
    current_year = datetime.utcnow().year
    ranges = re.findall(
        r"(20\d{2}|19\d{2})\s*[-–—to]+\s*(20\d{2}|19\d{2}|[Pp]resent|[Cc]urrent|[Nn]ow)",
        text,
    )
    if ranges:
        total = 0
        for start_str, end_str in ranges:
            start = int(start_str)
            if end_str[0].isdigit():
                end = int(end_str)
            else:
                end = current_year
            total += max(0, end - start)
        if total > 0:
            return total

    # Look for graduation year and estimate from there
    grad = re.findall(
        r"(?:graduat|class of|batch of)\w*\s*(?:in\s+)?(\d{4})",
        text,
        re.IGNORECASE,
    )
    if grad:
        earliest = min(int(y) for y in grad)
        years = current_year - earliest
        if 0 < years < 50:
            return years

    return None


def _extract_titles(text: str) -> list[str]:
    """Extract job titles from text."""
    titles = set()
    for pattern in TITLE_PATTERNS:
        matches = re.findall(pattern, text, re.IGNORECASE | re.MULTILINE)
        for m in matches:
            title = m.strip() if isinstance(m, str) else m
            if title and len(title) > 3:
                titles.add(title.strip())

    # Also look for explicit title lines (common resume format: "Title at Company" or "Title | Company")
    title_line_pattern = r"(?:^|\n)\s*((?:Senior |Junior |Lead |Staff |Principal )?(?:\w+\s+){0,3}(?:Engineer|Developer|Scientist|Analyst|Manager|Designer|Architect|Consultant|Director|Coordinator|Intern))\s*(?:at|@|\||-|,)\s*\w+"
    line_matches = re.findall(title_line_pattern, text, re.IGNORECASE | re.MULTILINE)
    for m in line_matches:
        m = m.strip()
        if m and len(m) > 3:
            titles.add(m)

    # Clean up: remove any titles that contain newlines or section headers
    cleaned = set()
    for t in titles:
        # Strip leading section headers and newlines
        t = re.sub(r"^.*\n\s*", "", t).strip()
        if t and len(t) > 3:
            cleaned.add(t)

    return list(cleaned)


def _extract_education(text: str) -> list[str]:
    """Extract education entries from text."""
    education = []
    for pattern in DEGREE_PATTERNS:
        matches = re.finditer(pattern, text, re.IGNORECASE)
        for m in matches:
            entry = m.group(0).strip()
            # Clean up trailing punctuation
            entry = re.sub(r"[,.\n]+$", "", entry).strip()
            if entry and len(entry) > 2:
                education.append(entry)

    # Also look for university/college names
    uni_pattern = r"(?:University|College|Institute|School)\s+(?:of\s+)?[\w\s]+"
    uni_matches = re.findall(uni_pattern, text, re.IGNORECASE)
    for u in uni_matches:
        u = u.strip()
        if u and u not in education and len(u) > 5:
            education.append(u)

    return education


def _extract_location(text: str) -> str | None:
    """Extract location preference from text."""
    # Look for explicit location preferences
    loc_patterns = [
        r"(?:location|based in|located in|residing in|living in)\s*:?\s*([\w\s,]+?)(?:\n|$|\.)",
        r"(?:prefer|seeking|looking for|open to)\s+(?:\w+\s+)*?(?:in|at)\s+([\w\s,]+?)(?:\n|$|\.)",
        r"(?:willing to relocate to|relocating to)\s+([\w\s,]+?)(?:\n|$|\.)",
        r"(?:remote|hybrid|on-?site)",
    ]
    for pattern in loc_patterns:
        match = re.search(pattern, text, re.IGNORECASE)
        if match:
            if match.lastindex:
                return match.group(1).strip()
            return match.group(0).strip()
    return None


async def parse_resume(resume_text: str) -> dict:
    """Parse resume text and extract structured information.

    Args:
        resume_text: Plain text content of a resume.

    Returns:
        Dictionary with keys: skills, experience_years, titles_held,
        education, location_preference.
    """
    if not resume_text or not resume_text.strip():
        return {
            "skills": [],
            "experience_years": None,
            "titles_held": [],
            "education": [],
            "location_preference": None,
        }

    skills = _extract_skills(resume_text)
    experience_years = _extract_experience_years(resume_text)
    titles_held = _extract_titles(resume_text)
    education = _extract_education(resume_text)
    location_preference = _extract_location(resume_text)

    return {
        "skills": skills,
        "experience_years": experience_years,
        "titles_held": titles_held,
        "education": education,
        "location_preference": location_preference,
    }
