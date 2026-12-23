// Textos dos documentos aceitos no sistema real (modo api).
// RASCUNHOS técnicos: precisam de revisão jurídica antes do piloto (docs/PENDENCIAS.md P25).
//
// IMPORTANTE: ao mudar qualquer texto aqui, aumente a versão correspondente em
// backend/contas/documentos.py. O backend recusa aceites de versões antigas, e assim cada
// Consentimento gravado aponta para o texto que a pessoa realmente leu.

/** Compromissos do Termo de Adoção Responsável (piloto: sem taxa, sem visita domiciliar). */
export const TERMO_ADOCAO = [
  'Cuidar do animal com alimentação, água, abrigo, vacinas e atendimento veterinário.',
  'Não vender, doar ou abandonar o animal. Se não puder mais ficar com ele, avisar a instituição para que ela encontre outro lar.',
  'Manter o animal castrado (ou permitir a castração agendada, no caso de filhotes).',
  'Enviar fotos ou vídeos do animal pelo Audota em três momentos: 1 mês, 6 meses e 1 ano depois da adoção. O envio é obrigatório.',
  'Manter nome, e-mail e telefone atualizados para a instituição conseguir falar comigo.',
  'A adoção é gratuita: nenhuma taxa pode ser cobrada por ela.',
]

export interface SecaoDocumento { titulo: string; paragrafos: string[] }

export const TERMOS_USO: SecaoDocumento[] = [
  { titulo: 'O que é o Audota', paragrafos: [
    'O Audota é uma plataforma pública e gratuita de adoção responsável de cães e de denúncia de maus-tratos na Quarta Colônia (RS). No piloto, atende São João do Polêsine, em parceria com uma ONG local e com a prefeitura.',
  ] },
  { titulo: 'Conta de cidadão', paragrafos: [
    'Para pedir adoção ou denunciar é preciso ter conta com e-mail confirmado, CPF válido e telefone. Os dados devem ser verdadeiros e são de responsabilidade de quem se cadastra.',
    'A conta é pessoal. Não compartilhe sua senha.',
  ] },
  { titulo: 'Adoção', paragrafos: [
    'A instituição responsável analisa cada pedido e pode aprová-lo ou recusá-lo. A adoção só é concluída quando o adotante aceita o Termo de Adoção Responsável na retirada.',
    'Depois da adoção, o envio de fotos ou vídeos em 1 mês, 6 meses e 1 ano é obrigatório.',
    'É proibido vender animais ou anunciar venda na plataforma.',
  ] },
  { titulo: 'Denúncias', paragrafos: [
    'Denúncias não são anônimas: a identidade de quem denuncia é vista apenas pela fiscalização da prefeitura, para coibir denúncias falsas. A instituição e a pessoa denunciada não têm acesso a ela.',
    'Denúncia falsa pode configurar crime (art. 339 e 340 do Código Penal). Em caso de perigo imediato, ligue 190.',
  ] },
  { titulo: 'Suspensão de contas', paragrafos: [
    'Contas usadas para fraude, venda de animais, denúncias sabidamente falsas ou desrespeito podem ser suspensas pela equipe Audota.',
  ] },
]

export const POLITICA_PRIVACIDADE: SecaoDocumento[] = [
  { titulo: 'Quem cuida dos seus dados', paragrafos: [
    'A ONG parceira é controladora dos dados de adoção e acompanhamento dos seus cães. A Prefeitura de São João do Polêsine é controladora dos dados das denúncias. A equipe Audota opera a plataforma em nome delas.',
  ] },
  { titulo: 'Quais dados tratamos e por quê', paragrafos: [
    'Nome, e-mail, telefone e CPF: para criar sua conta, confirmar sua identidade e permitir contato sobre a adoção ou a denúncia.',
    'Respostas do pedido de adoção (moradia, outros animais, motivo): para a instituição avaliar a adoção responsável.',
    'Fotos e vídeos de acompanhamento: para comprovar o bem-estar do animal, como prevê o termo de adoção.',
    'Denúncias (descrição, endereço, localização, fotos): para a fiscalização municipal apurar o caso.',
  ] },
  { titulo: 'Quem vê o quê', paragrafos: [
    'Seu CPF aparece mascarado em todo o sistema. Só a fiscalização vê o CPF completo, e apenas na tela da denúncia.',
    'A instituição vê nome, e-mail, telefone e CPF mascarado de quem pediu para adotar um dos seus cães.',
    'A identidade de quem denuncia é vista apenas pela fiscalização, e cada acesso fica registrado.',
    'Fotos de denúncia e de acompanhamento não são públicas.',
  ] },
  { titulo: 'Por quanto tempo', paragrafos: [
    'Guardamos os dados pelo tempo necessário para cada finalidade e para cumprir obrigações legais. Os prazos propostos estão em análise jurídica.',
  ] },
  { titulo: 'Seus direitos', paragrafos: [
    'Você pode pedir acesso, correção ou exclusão dos seus dados, entre outros direitos da LGPD, pelo contato da equipe Audota. Alguns registros (como denúncias e prova de consentimento) podem precisar ser mantidos por obrigação legal.',
  ] },
]
