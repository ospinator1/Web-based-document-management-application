from rest_framework import views, permissions, status
from rest_framework.response import Response


class ProfileView(views.APIView):
    """Сервис приложения: получение профиля текущего пользователя."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        # Явная проверка: если пользователь не прошел аутентификацию,
        # возвращаем 401 вместо того, чтобы полагаться на permission_classes
        if not request.user.is_authenticated:
            return Response(
                {'error': 'Требуется авторизация'}, 
                status=status.HTTP_401_UNAUTHORIZED
            )

        user = request.user
        
        # Безопасное получение названия отдела (защита от AttributeError)
        department_name = None
        if hasattr(user, 'department') and user.department:
            department_name = user.department.name

        return Response({
            'id': user.id,
            'username': user.username,
            'email': user.email,
            'first_name': user.first_name,
            'last_name': user.last_name,
            'role': user.role,
            'department': department_name,
            'position': getattr(user, 'position', ''),
        })