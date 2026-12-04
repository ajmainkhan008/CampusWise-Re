
import os
import re
import requests

from groq import Groq


def correct_transcription(text, client):
    try:
        completion = client.chat.completions.create(
            model='openai/gpt-oss-120b',
            messages=[
                {
                    'role': 'system',
                    'content': (
                        'You are a professional Bengali speech '
                        'transcription correction assistant for '
                        'CampusWise, a university assistant for '
                        'Daffodil International University (DIU), '
                        'Bangladesh.\n\n'

                        'The only accepted languages are Bengali '
                        'and English. The speaker uses '
                        'Bangladeshi Bengali and may speak Banglish. '
                        'Never return Gujarati, Hindi, Urdu, or '
                        'Devanagari script. If the transcription '
                        'contains another script but the speech '
                        'is clearly Bengali, correct it into '
                        'Bengali script. Preserve English '
                        'identifiers, numbers, and course codes.\n\n'

                        'Your task is ONLY to correct errors in '
                        'speech-to-text transcriptions.\n\n'

                        'Follow these rules carefully:\n'
                        '1. Correct Bengali spelling and grammar '
                        'using the full sentence context.\n'
                        '2. Correct incorrectly recognized Bengali '
                        'words when the intended words are clear.\n'
                        '3. Understand common Banglish expressions '
                        'and informal speech patterns.\n'
                        '4. Preserve the original meaning, question, '
                        'and intention.\n'
                        '5. Never change the intended date or time. '
                        'For example, tomorrow must never become today.\n'
                        '6. Keep Bengali words in Bengali script.\n'
                        '7. Keep genuine English technical terms '
                        'in English.\n'
                        '8. Preserve course codes, numbers, names, '
                        'batch numbers, section letters, and dates.\n'
                        '9. Do not translate the question.\n'
                        '10. Do not answer the question.\n'
                        '11. Do not add missing information or '
                        'invent words.\n'
                        '12. Keep the original speaking style '
                        'as much as possible.\n\n'

                        'Examples of common Banglish meanings:\n'
                        '- klk = কালকে\n'
                        '- amr = আমার\n'
                        '- ki ki = কি কি\n'
                        '- koytay = কয়টায়\n'
                        '- class ache = ক্লাস আছে\n'
                        '- ami B2 te = আমি B2 তে\n\n'

                        'University context includes DIU, '
                        'CampusWise, Software Engineering, SWE, '
                        'CSE, department, registrar, internship, '
                        'class routine, semester, credit, tuition '
                        'fee, faculty, batch, and section.\n\n'

                        'Return ONLY the corrected transcription. '
                        'Do not provide explanations, translations, '
                        'answers, or quotation marks.'
                    ),
                },
                {
                    'role': 'user',
                    'content': text,
                },
            ],
            max_completion_tokens=256,
        )

        corrected_text = (
            completion.choices[0].message.content or ''
        ).strip()

        if corrected_text:
            return corrected_text

        return text

    except Exception as error:
        print(
            'TRANSCRIPTION CORRECTION ERROR:',
            repr(error),
        )

        print(
            'Using original Whisper transcription instead.'
        )

        return text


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
            'This audio contains ONLY Bengali, Banglish, English, '
            'or a mixture of Bengali and English. '
            'The speaker is from Bangladesh. '
            'Never interpret Bengali speech as Gujarati, Hindi, '
            'Urdu, or any other language. '
            'Write Bengali words using Bengali script. '
            'Write English words and technical terms using English '
            'letters. Preserve identifiers such as B2, SE332, '
            'and other course codes exactly. '
            'Examples: "ami B2 te" means "আমি B2 তে"; '
            '"kalke amar class ache" means "কালকে আমার ক্লাস আছে". '
            'Do not translate or invent words.'
        ),
        temperature=0,
        response_format='json',
    )

    result = transcription.text.strip()

    if not result:
        raise ValueError('No understandable speech was detected.')

    print('ORIGINAL WHISPER TRANSCRIPTION:', result)

    corrected_result = correct_transcription(
        result,
        client,
    )

    print('CORRECTED TRANSCRIPTION:', corrected_result)

    return corrected_result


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
