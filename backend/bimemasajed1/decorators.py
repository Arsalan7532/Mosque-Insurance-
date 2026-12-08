from functools import wraps
from django.http import JsonResponse
from django.shortcuts import redirect


def is_json_request(request):
    content_type = request.content_type or ''
    accept = request.headers.get('Accept', '')
    x_requested_with = request.headers.get('X-Requested-With', '')
    return (
        'application/json' in content_type
        or 'application/json' in accept
        or x_requested_with == 'XMLHttpRequest'
    )


def custom_login_required(view_func):
    @wraps(view_func)
    def wrapper(request, *args, **kwargs):
        if request.session.get('is_logged_in', False):
            return view_func(request, *args, **kwargs)
        if is_json_request(request):
            return JsonResponse(
                {'error': 'ابتدا وارد حساب کاربری خود شوید.'},
                status=401,
            )
        return redirect(f'/account/login/?next={request.path}')
    return wrapper
