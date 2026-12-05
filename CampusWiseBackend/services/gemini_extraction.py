
"""
Groq Extraction Service for CampusWise Internship Management.
Extracts structured internship announcements from CDC email notices.
"""

import os
import json
import re
import hashlib
import logging
from typing import Dict, Any, Tuple
from datetime import datetime

logger = logging.getLogger(__name__)


def compute_content_hash(text: str) -> str:
    """
    Computes a deterministic SHA-256 hash of normalized text for duplicate detection.
    """
    normalized = " ".join(text.strip().lower().split())
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()


def sanitize_input_text(text: str) -> str:
    """
    Sanitizes raw text to prevent XSS and malicious script injection.
    """
    if not text:
        return ""

    sanitized = re.sub(
        r'<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>',
        '',
        text,
        flags=re.IGNORECASE
    )

    sanitized = re.sub(
        r'on\w+\s*=\s*(?:"[^"]*"|\'[^\']*\'|[^\s>]+)',
        '',
        sanitized,
        flags=re.IGNORECASE
    )

    sanitized = re.sub(
        r'javascript:[^\s"\'<>]+',
        '',
        sanitized,
        flags=re.IGNORECASE
    )

    return sanitized.strip()


def heuristic_fallback_extractor(
    subject: str,
    content: str,
    source_link: str = ""
) -> Dict[str, Any]:
    """
    Fallback parser when Groq API is unavailable.
    """

    url_pattern = r'https?://[^\s<>"]+|www\.[^\s<>"]+'
    urls = re.findall(url_pattern, content)
    application_url = source_link or (urls[0] if urls else "")

    email_pattern = r'[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+'
    emails = re.findall(email_pattern, content)
    application_email = emails[0] if emails else ""

    deadline_val = None

    deadline_match = re.search(
        r'(?:deadline|last date(?: of application| to apply)?|apply before|due date|apply by)(?:[\s:]+(?:is)?[\s:]*)([0-9]{1,4}[-/][0-9]{1,2}[-/][0-9]{1,4}|[A-Za-z]+ \d{1,2}(?:st|nd|rd|th)?,? \d{4}|\d{1,2}(?:st|nd|rd|th)? [A-Za-z]+,? \d{4})',
        content,
        re.IGNORECASE
    )

    if deadline_match:
        raw_date_str = deadline_match.group(1)

        clean_date_str = re.sub(
            r'(\d+)(st|nd|rd|th)',
            r'\1',
            raw_date_str,
            flags=re.IGNORECASE
        ).replace(',', '').strip()

        for fmt in (
            '%Y-%m-%d',
            '%d-%m-%Y',
            '%d/%m/%Y',
            '%m/%d/%Y',
            '%B %d %Y',
            '%b %d %Y',
            '%d %B %Y',
            '%d %b %Y'
        ):
            try:
                dt = datetime.strptime(clean_date_str, fmt)
                deadline_val = dt.strftime('%Y-%m-%d')
                break
            except ValueError:
                continue

    employment_type = "On-site"

    lower_content = content.lower()
    lower_subject = subject.lower()
    lower_combined = f"{lower_subject} {lower_content}"

    if "remote" in lower_content:
        employment_type = "Remote"
    elif "hybrid" in lower_content:
        employment_type = "Hybrid"
    elif "part-time" in lower_content or "part time" in lower_content:
        employment_type = "Part-time"
    elif "full-time" in lower_content or "full time" in lower_content:
        employment_type = "Full-time"

    stipend_val = ""

    stipend_match = re.search(
        r'(?:stipend|salary|remuneration|allowance)[:\s]+([^\n\r,.]+)',
        content,
        re.IGNORECASE
    )

    if stipend_match:
        stipend_val = stipend_match.group(1).strip()
    elif "unpaid" in lower_content:
        stipend_val = "Unpaid"

    is_non_internship = (
        ('full-time software engineer' in lower_combined or
         'full time software engineer' in lower_combined) or
        ('permanent job' in lower_combined or
         'career opportunity: full-time' in lower_combined) or
        ('full-time' in lower_subject and
         'intern' not in lower_combined)
    )

    is_intern = not is_non_internship and any(
        word in lower_combined
        for word in [
            'intern',
            'internship',
            'trainee',
            'fellowship',
            'apprenticeship'
        ]
    )

    company_name = ""
    position = subject.strip()

    if ":" in subject:
        parts = subject.split(":", 1)
        company_name = parts[0].strip()
        position = parts[1].strip()

    elif " - " in subject:
        parts = subject.split(" - ", 1)
        company_name = parts[0].strip()
        position = parts[1].strip()

    else:
        comp_match = re.search(
            r'(?:at|with|for)\s+([A-Za-z0-9\s&.,]+)',
            subject,
            re.IGNORECASE
        )

        if comp_match:
            company_name = comp_match.group(1).strip()

            position = re.split(
                r'\s+(?:at|with|for)\s+',
                subject,
                flags=re.IGNORECASE
            )[0].strip()

        else:
            known_companies = [
                'ABC Technologies',
                'Grameenphone',
                'BASH',
                'foodpanda',
                'NNC',
                'TechNova'
            ]

            for comp in known_companies:
                if subject.lower().startswith(comp.lower()):
                    company_name = comp

                    remainder = subject[len(comp):].strip(" -:")

                    if remainder:
                        position = remainder

                    break

    return {
        "category": "internship" if is_intern else "other",
        "is_internship": is_intern,
        "company_name": company_name,
        "position": position,
        "description": content.strip()[:1000],
        "eligibility": "",
        "required_skills": [],
        "location": "Dhaka, Bangladesh" if "dhaka" in lower_content else "",
        "employment_type": employment_type,
        "stipend": stipend_val,
        "application_deadline": deadline_val,
        "application_url": application_url,
        "application_email": application_email,
        "application_instructions": "Please review the original notice details to complete application.",
        "source_title": subject.strip(),
        "extraction_notes": [
            "Extracted via fallback parser. Please verify and fill missing fields manually."
        ]
    }


def extract_internship_with_gemini(
    email_subject: str,
    email_content: str,
    source_link: str = ""
) -> Tuple[str, Dict[str, Any]]:
    """
    Uses Groq API to extract structured internship information.

    Function name retained for compatibility with existing CampusWise files.

    Returns:
        (status, result_dict)

    Status values:
        success
        partial
        not_internship
        failed
    """

    clean_subject = sanitize_input_text(email_subject)
    clean_content = sanitize_input_text(email_content)

    api_key = os.getenv("GROQ_API_KEY")
    model_name = os.getenv(
        "GROQ_MODEL",
        "openai/gpt-oss-120b"
    )

    if not api_key:
        logger.warning(
            "GROQ_API_KEY not configured. Invoking heuristic fallback extractor."
        )

        fallback = heuristic_fallback_extractor(
            clean_subject,
            clean_content,
            source_link
        )

        status = (
            "partial"
            if fallback.get("is_internship")
            else "not_internship"
        )

        fallback["extraction_notes"].append(
            "GROQ_API_KEY is not set in .env. Admin review required."
        )

        return status, fallback

    try:
        from groq import Groq

        client = Groq(api_key=api_key)

        prompt = f"""You are an expert AI system extracting university internship notices from Career Development Center (CDC) emails.

Analyze the email carefully.

SUBJECT: {clean_subject}

SOURCE LINK: {source_link}

CONTENT:
{clean_content}

IMPORTANT SOURCE PRIORITY RULES:

1. Treat the email BODY as the primary source of information.
2. Extract the company name, position, description, eligibility, skills, location, stipend, deadline, and application details from the BODY.
3. Do NOT assume the company name in the SUBJECT is the actual hiring company.
4. If the SUBJECT and BODY mention different company names, use the company name from the BODY.
5. Preserve the original email SUBJECT exactly in source_title.
6. If the subject and body appear to refer to different companies, add a clear warning to extraction_notes. Explain the mismatch and recommend admin review.
7. Never replace information from the BODY just to make it match the SUBJECT.
8. Never invent information.

INTERNSHIP CLASSIFICATION:

1. Determine whether this is a genuine internship or traineeship opportunity.
2. An opportunity explicitly described as an internship or traineeship should be classified as an internship, even if it also uses terms such as paid volunteer or student opportunity.
3. Do not classify ordinary jobs, general volunteer opportunities, seminars, surveys, examination routines, university announcements, or course advertisements as internships unless they explicitly offer an internship or traineeship.
4. If it is not an internship, set is_internship to false and category to "other".
5. If it is a genuine internship, set is_internship to true and category to "internship".

EXTRACTION RULES:

- Extract only information clearly supported by the email.
- Use an empty string for missing text fields.
- Use an empty list for missing required_skills.
- Use null for a missing application_deadline.
- Convert valid deadlines to YYYY-MM-DD.
- Keep application URLs exactly as provided.
- Keep source_title exactly equal to the original email subject.
- Add warnings to extraction_notes when information is inconsistent, ambiguous, or needs admin review.

REQUIRED JSON STRUCTURE:

{{
    "category": "internship or other",
    "is_internship": true,
    "company_name": "",
    "position": "",
    "description": "",
    "eligibility": "",
    "required_skills": [],
    "location": "",
    "employment_type": "Full-time / Part-time / Remote / On-site / Hybrid",
    "stipend": "",
    "application_deadline": null,
    "application_url": "",
    "application_email": "",
    "application_instructions": "",
    "source_title": "{clean_subject}",
    "extraction_notes": []
}}

Return ONLY a valid JSON object. Do not include Markdown or explanations outside the JSON.
"""

        response = client.chat.completions.create(
            model=model_name,
            messages=[
                {
                    "role": "user",
                    "content": prompt
                }
            ],
            temperature=0.1,
            response_format={
                "type": "json_object"
            }
        )

        # Read and validate the Groq response.
        message = response.choices[0].message
        response_text = message.content

        if not response_text:
            raise ValueError("Groq returned an empty response")

        response_text = response_text.strip()

        # Parse the JSON response.
        extracted_data = json.loads(response_text)

        # Handle JSON encoded as a string.
        if isinstance(extracted_data, str):
            extracted_data = json.loads(extracted_data)

        # Handle an array containing the extraction object.
        if isinstance(extracted_data, list):
            extracted_data = next(
                (
                    item for item in extracted_data
                    if isinstance(item, dict)
                    and "is_internship" in item
                ),
                None
            )

        # Confirm that the final result is a dictionary.
        if not isinstance(extracted_data, dict):
            logger.error(
                "Unexpected Groq JSON response type: %s. Response preview: %s",
                type(extracted_data).__name__,
                response_text[:1000]
            )
            raise ValueError(
                "Groq response does not contain a valid JSON object"
            )

        # Validate internship classification.
        if not isinstance(extracted_data.get("is_internship"), bool):
            raise ValueError(
                "Invalid internship classification from Groq"
            )

        # Ensure extraction_notes is always a list.
        extracted_data.setdefault("extraction_notes", [])

        if not isinstance(extracted_data["extraction_notes"], list):
            extracted_data["extraction_notes"] = [
                str(extracted_data["extraction_notes"])
            ]

        # Ensure category is consistent with classification.
        if extracted_data["is_internship"]:
            extracted_data["category"] = "internship"
        else:
            extracted_data["category"] = "other"

        # Preserve the original email subject.
        extracted_data["source_title"] = clean_subject

        # Validate the application deadline.
        deadline_str = extracted_data.get("application_deadline")

        if deadline_str:
            try:
                datetime.strptime(deadline_str, "%Y-%m-%d")

            except (ValueError, TypeError):
                extracted_data["application_deadline"] = None

                extracted_data["extraction_notes"].append(
                    "Deadline was not in YYYY-MM-DD format and was reset."
                )

        # Return the appropriate extraction status.
        if not extracted_data["is_internship"]:
            return "not_internship", extracted_data

        return "success", extracted_data

    except Exception as exc:
        logger.exception(
            "Error during Groq extraction: %s: %s",
            type(exc).__name__,
            str(exc)
        )

        fallback = heuristic_fallback_extractor(
            clean_subject,
            clean_content,
            source_link
        )

        fallback["extraction_notes"].append(
            f"Groq API error ({type(exc).__name__}). Fallback extraction used."
        )

        return "partial", fallback
