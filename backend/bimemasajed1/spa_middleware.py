from django.shortcuts import render

class ReactSPAMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        path = request.path

        # مسیرهای اختصاصی بک‌اند، پنل ادمین، فایل‌های استاتیک و مدیا دست‌نخورده به جنگو می‌روند
        if (
            path == '/Admin'
            or path.startswith('/Admin/')
            or path == '/admin'
            or path.startswith('/admin/')
            or path.startswith('/api/')
            or path.startswith('/static/')
            or path.startswith('/assets/')
            or path.startswith('/media/')
            or path.startswith('/insurance/alldata/')
        ):
            return self.get_response(request)

        # تمام درخواست‌های GET برای صفحات سایت، همان ظاهر اصلی React (dist/index.html) را نمایش می‌دهند
        # در حالی که درخواست‌های POST (ذخیره فرم‌ها، پرداخت و...) به ویوهای جنگو می‌روند
        if request.method == 'GET':
            return render(request, 'index.html')

        return self.get_response(request)