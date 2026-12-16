# analytics/views.py
from django.http import HttpResponse
from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django.db.models import Count
from documents.models import Document
from users.models import RoleEnum
from .services import ReportService
from notifications.tasks import generate_report_async  # <-- ИСПРАВЛЕНО: импорт из notifications.tasks


class DashboardAnalyticsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.role != RoleEnum.DIRECTOR:
            return Response({'error': 'Forbidden'}, status=403)
        by_dept = Document.objects.values('target_department__name').annotate(count=Count('id')).order_by('-count')
        by_status = Document.objects.values('status').annotate(count=Count('id')).order_by('status')
        return Response({
            'by_dept': [{'name': item['target_department__name'] or 'Публичный', 'count': item['count']} for item in by_dept],
            'by_status': [{'status': item['status'], 'count': item['count']} for item in by_status],
        })


class ReportView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, fmt):
        if request.user.role != RoleEnum.DIRECTOR:
            return HttpResponse(status=403)
        if fmt == 'pdf':
            content = ReportService.to_pdf()
            resp = HttpResponse(content, content_type='application/pdf')
            resp['Content-Disposition'] = 'attachment; filename="report.pdf"'
            return resp
        if fmt == 'xlsx':
            content = ReportService.to_excel()
            resp = HttpResponse(content, content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
            resp['Content-Disposition'] = 'attachment; filename="report.xlsx"'
            return resp
        return HttpResponse(status=400)


class GenerateReportView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, fmt):
        if request.user.role != RoleEnum.DIRECTOR:
            return Response({'error': 'Forbidden'}, status=403)
        generate_report_async.delay(request.user.id, fmt)
        return Response({'status': 'queued'})