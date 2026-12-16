from django.urls import path
from .views import DashboardAnalyticsView, ReportView, GenerateReportView

urlpatterns = [
    path('dashboard/', DashboardAnalyticsView.as_view()),
    path('report/<str:fmt>/', ReportView.as_view()),
    path('report/generate/<str:fmt>/', GenerateReportView.as_view()),
]