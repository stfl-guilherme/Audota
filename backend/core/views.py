from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect
from rest_framework.views import APIView


@method_decorator(csrf_protect, name="dispatch")
class ApiComCsrf(APIView):
    """
    O DRF só confere CSRF de quem JÁ está logado. Login e cadastro são feitos por visitantes,
    então forçamos a checagem aqui: um site malicioso não consegue logar alguém na conta dele
    (login CSRF) nem criar contas usando o navegador da vítima.
    """
