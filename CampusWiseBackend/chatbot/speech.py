
import os
import re
import requests

from groq import Groq


def transcribe_audio(audio_file):
    api_key = os.getenv('GROQ_API_KEY')

    if not api_key:
        raise ValueError(
            'GROQ_API_KEY is missing from the environment.'
        )

    audio_file.seek(0)
    audio_data = audio_file.read()

    if not audio_data:
        raise ValueError('The audio recording is empty.')

    client = Groq(api_key=api_key)

    transcription = client.audio.transcriptions.create(
        file=(
            audio_file.name,
            audio_data,
        ),
        model='whisper-large-v3',
        prompt=(
            'CampusWise, Daffodil International University (DIU), '
            'Bangladesh. The speaker may use Bengali, Banglish, '
            'English, or mix languages. Write Bengali speech in '
            'Bengali script, never Hindi or Devanagari. For Banglish, '
            'write Bengali words in Bengali script and retain genuine '
            'English technical terms in English. Transcribe English '
            'normally. Do not translate or invent missing words. '
            'Important terms: DIU, CampusWise, Software Engineering, '
            'SWE, department, registrar, internship, class routine, '
            'semester, credit, tuition fee, faculty.'
        ),
        temperature=0,
        response_format='json',
    )

    result = transcription.text.strip()

    if not result:
        raise ValueError('No understandable speech was detected.')

    return result


def prepare_text_for_speech(text):
    pronunciation_rules = {
        'SWE': 'S. W. E.',
        'DIU': 'D. I. U.',
        'CSE': 'C. S. E.',
        'API': 'A. P. I.',
        'AI': 'A. I.',
        'CGPA': 'C. G. P. A.',
        'ID': 'I. D.',
        'UI': 'U. I.',
        'URL': 'U. R. L.',
        'SQL': 'S. Q. L.',
        'OOP': 'O. O. P.',
        'DBMS': 'D. B. M. S.',
        'OS': 'O. S.',
        'HTML': 'H. T. M. L.',
        'CSS': 'C. S. S.',
        'JS': 'J. S.',
        'GPA': 'G. P. A.',
        'ICT': 'I. C. T.',
    }

    for word, pronunciation in pronunciation_rules.items():
        text = re.sub(
            rf'\b{re.escape(word)}\b',
            pronunciation,
            text,
            flags=re.IGNORECASE,
        )

    return text


def generate_speech(text):
    api_key = os.getenv('ELEVENLABS_API_KEY')
    voice_id = os.getenv('ELEVENLABS_VOICE_ID')

    if not api_key:
        raise ValueError(
            'ELEVENLABS_API_KEY is missing from the environment.'
        )

    if not voice_id:
        raise ValueError(
            'ELEVENLABS_VOICE_ID is missing from the environment.'
        )

    if not text or not text.strip():
        raise ValueError('No text was provided for speech generation.')

    speech_text = prepare_text_for_speech(text)

    url = f'https://api.elevenlabs.io/v1/text-to-speech/{voice_id}'

    headers = {
        'xi-api-key': api_key,
        'Content-Type': 'application/json',
        'Accept': 'audio/mpeg',
    }

    payload = {
        'text': speech_text,
        'model_id': 'eleven_v3',
        'voice_settings': {
            'stability': 0.45,
            'similarity_boost': 0.80,
            'style': 0.25,
            'use_speaker_boost': True,
        },
    }

    response = requests.post(
        url,
        headers=headers,
        json=payload,
        params={
            'output_format': 'mp3_22050_32',
        },
        timeout=60,
    )

    if response.status_code != 200:
        raise ValueError(
            f'ElevenLabs API error ({response.status_code}): '
            f'{response.text}'
        )

    return response.content
