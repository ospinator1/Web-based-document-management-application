import io
from django.db.models import Count
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from openpyxl import Workbook
from documents.models import Document


class ReportService:
    @staticmethod
    def build_dataset():
        by_dept = Document.objects.values('target_department__name').annotate(count=Count('id')).order_by('-count')
        by_status = Document.objects.values('status').annotate(count=Count('id')).order_by('status')
        return {
            'by_dept': [{'name': d['target_department__name'] or 'Публичный', 'count': d['count']} for d in by_dept],
            'by_status': [{'status': s['status'], 'count': s['count']} for s in by_status],
        }

    @staticmethod
    def to_pdf() -> bytes:
        data = ReportService.build_dataset()
        buf = io.BytesIO()
        pdf = canvas.Canvas(buf, pagesize=A4)
        pdf.setFont('Helvetica-Bold', 14)
        pdf.drawString(50, 800, 'Отчёт по документам')
        pdf.setFont('Helvetica', 11)
        y = 760
        pdf.drawString(50, y, 'По отделам:')
        y -= 20
        for row in data['by_dept']:
            pdf.drawString(60, y, f"{row['name']}: {row['count']}")
            y -= 16
        y -= 10
        pdf.drawString(50, y, 'По статусам:')
        y -= 20
        for row in data['by_status']:
            pdf.drawString(60, y, f"{row['status']}: {row['count']}")
            y -= 16
        pdf.showPage()
        pdf.save()
        return buf.getvalue()

    @staticmethod
    def to_excel() -> bytes:
        data = ReportService.build_dataset()
        wb = Workbook()
        ws = wb.active
        ws.title = 'По отделам'
        ws.append(['Отдел', 'Количество'])
        for row in data['by_dept']:
            ws.append([row['name'], row['count']])
        ws2 = wb.create_sheet('По статусам')
        ws2.append(['Статус', 'Количество'])
        for row in data['by_status']:
            ws2.append([row['status'], row['count']])
        buf = io.BytesIO()
        wb.save(buf)
        return buf.getvalue()