
import os
from groq import Groq


def transcribe_audio(audio_file):
    api_key = os.getenv('GROQ_API_KEY')

    if not api_key:
        raise ValueError('GROQ_API_KEY is missing from the environment.')

    client = Groq(api_key=api_key)

    transcription = client.audio.transcriptions.create(
        file=(
            audio_file.name,
            audio_file.read(),
        ),
        model='whisper-large-v3',
        prompt=(
            'Audio recorded for CampusWise, a university assistant '
            'for Daffodil International University in Bangladesh. '

            'The speaker may speak Bengali, Banglish, or English. '

            'If the speaker speaks Bengali, write the transcription '
            'in Bengali script. Do not use Hindi or Devanagari script. '

            'If the speaker speaks Banglish, understand the Bengali '
            'meaning and write Bengali words in Bengali script. '
            'Keep genuine English technical terms in English. '

            'If the speaker speaks English, transcribe in English. '

            'Never translate Bengali speech into Hindi. '

            'University terminology includes DIU, Daffodil International '
            'University, Software Engineering, SWE, CampusWise, '
            'department, internship, class routine, and semester. '

            'Examples of Bengali speech: '
            'ডিপার্টমেন্টের হেড কে? '
            'এই সেমিস্টারের ক্রেডিট ফি কত?'
        ),
        temperature=0,
        response_format='json',
    )

    return transcription.text.strip()
