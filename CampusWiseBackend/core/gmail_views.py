
import os

from django.conf import settings
from django.core.cache import cache
from django.http import HttpResponse

from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status

from google_auth_oauthlib.flow import Flow


# LOCAL DEVELOPMENT ONLY.
# Remove this setting before production deployment.
os.environ['OAUTHLIB_INSECURE_TRANSPORT'] = '1'


GMAIL_SCOPES = [
    'https://www.googleapis.com/auth/gmail.readonly',
]

REDIRECT_URI = (
    'http://127.0.0.1:8000/api/integrations/gmail/callback/'
)

CREDENTIALS_FILE = (
    settings.BASE_DIR / 'internship_scrap' / 'gmail-oauth-client.json'
)

TOKEN_FILE = (
    settings.BASE_DIR / 'internship_scrap' / 'gmail-token.json'
)


class GmailConnectView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.role != 'admin' and not request.user.is_superuser:
            return Response(
                {'error': 'Only administrators can connect Gmail.'},
                status=status.HTTP_403_FORBIDDEN
            )

        if not CREDENTIALS_FILE.exists():
            return Response(
                {'error': 'Gmail OAuth credentials file was not found.'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

        try:
            flow = Flow.from_client_secrets_file(
                str(CREDENTIALS_FILE),
                scopes=GMAIL_SCOPES,
                redirect_uri=REDIRECT_URI,
                autogenerate_code_verifier=True
            )

            authorization_url, state = flow.authorization_url(
                access_type='offline',
                prompt='consent',
                include_granted_scopes='true'
            )

            # Save both the admin ID and PKCE code verifier.
            cache.set(
                f'gmail_oauth_state_{state}',
                {
                    'admin_id': request.user.id,
                    'code_verifier': flow.code_verifier
                },
                timeout=600
            )

            return Response({
                'authorization_url': authorization_url
            })

        except Exception as exc:
            print(
                'GMAIL OAUTH START ERROR:',
                type(exc).__name__,
                str(exc)
            )

            return Response(
                {
                    'error': (
                        'Could not start Gmail authorization. '
                        'Check backend terminal.'
                    )
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class GmailCallbackView(APIView):
    authentication_classes = []
    permission_classes = []

    def get(self, request):
        state = request.query_params.get('state')

        if not state:
            return HttpResponse(
                'Missing OAuth state. Please try connecting Gmail again.',
                status=400
            )

        oauth_data = cache.get(
            f'gmail_oauth_state_{state}'
        )

        if not oauth_data:
            return HttpResponse(
                'Invalid or expired OAuth state. Please try connecting Gmail again.',
                status=400
            )

        # Delete the state after retrieving it.
        cache.delete(f'gmail_oauth_state_{state}')

        admin_id = oauth_data.get('admin_id')
        code_verifier = oauth_data.get('code_verifier')

        if not admin_id or not code_verifier:
            return HttpResponse(
                'OAuth session information is incomplete. Please connect again.',
                status=400
            )

        if request.query_params.get('error'):
            return HttpResponse(
                'Google authorization was cancelled or denied.',
                status=400
            )

        if not CREDENTIALS_FILE.exists():
            return HttpResponse(
                'Gmail OAuth credentials file was not found.',
                status=500
            )

        try:
            flow = Flow.from_client_secrets_file(
                str(CREDENTIALS_FILE),
                scopes=GMAIL_SCOPES,
                state=state,
                redirect_uri=REDIRECT_URI,
                code_verifier=code_verifier
            )

            flow.fetch_token(
                authorization_response=request.build_absolute_uri()
            )

        except Exception as exc:
            print(
                'GMAIL OAUTH TOKEN ERROR:',
                type(exc).__name__,
                str(exc)
            )

            return HttpResponse(
                'Could not complete Gmail authorization. Please check backend terminal.',
                status=400
            )

        credentials = flow.credentials

        if not credentials.refresh_token:
            print(
                'GMAIL OAUTH ERROR: '
                'Google did not provide a refresh token.'
            )

            return HttpResponse(
                'Google did not provide a refresh token. Please revoke the '
                'previous CampusWise permission and connect again.',
                status=400
            )

        try:
            TOKEN_FILE.parent.mkdir(
                parents=True,
                exist_ok=True
            )

            TOKEN_FILE.write_text(
                credentials.to_json(),
                encoding='utf-8'
            )

        except Exception as exc:
            print(
                'GMAIL TOKEN SAVE ERROR:',
                type(exc).__name__,
                str(exc)
            )

            return HttpResponse(
                'Gmail authorization succeeded, but the token could not be saved. Check backend terminal.',
                status=500
            )

        return HttpResponse(
            'Gmail connected successfully! You can close this page and '
            'return to CampusWise.'
        )
