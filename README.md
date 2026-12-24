# Açougue Rei da Tijuca

Site de catálogo digital e pedidos online para o **Açougue Rei da Tijuca**, com integração direta para envio do pedido formatado via WhatsApp.

## 🔗 Acesse o site
[Abrir catálogo online](https://reidatijuca.siteslab.workers.dev)

## ✨ Funcionalidades
- **Catálogo dinâmico:** lê os produtos e preços automaticamente de uma planilha publicada em CSV.
- **Busca e filtros por categoria:** Bovino, Miúdos Bovinos, Aves, Suínos, Pescados e Especiais.
- **Validação de peso:** exige unidade explícita (`g` ou `kg`) para evitar pedidos ambíguos (ex.: `500g`, `1kg`, `1,5kg`).
- **Soma automática no carrinho:** adicionar o mesmo corte por peso mais de uma vez converte e soma internamente (ex.: `500g` + `500g` = `1 kg`).
- **Pedido pronto no WhatsApp:** envia os itens, dados de entrega, forma de pagamento e observações em uma mensagem organizada.

## 🛠️ Tecnologias
- HTML5, CSS3 e JavaScript puro (sem frameworks)
