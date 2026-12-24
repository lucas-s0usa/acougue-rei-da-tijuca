# 🥩 Açougue Rei da Tijuca

Site de catálogo digital e pedidos online desenvolvido para o **Açougue Rei da Tijuca**. A aplicação consome os produtos e preços diretamente de uma planilha publicada em CSV, permite montar o carrinho com validação de peso e envia o pedido formatado direto para o WhatsApp.

## 🔗 Acesse o site
**[Abrir catálogo online](https://reidatijuca.siteslab.workers.dev)**

## 📸 Prévia do projeto

### Página inicial
<img width="1854" height="980" alt="3db577f2-f386-4fa5-9358-cfd3826d065b" src="https://github.com/user-attachments/assets/9d599f16-fe58-493e-9ee3-6a2385b34087" />

### Catálogo e filtros
<img width="1853" height="978" alt="32dd5638-2928-4d1f-828f-e9d50818934a" src="https://github.com/user-attachments/assets/9ea7cf2b-3ca6-4785-9a87-aedf27567d29" />

### Carrinho e finalização
<img width="1852" height="979" alt="acec0c49-2665-4aa9-89d5-62f159f23774" src="https://github.com/user-attachments/assets/259bae16-b840-4f69-abd3-0c79da55f623" />

## ✨ Funcionalidades
- **Catálogo dinâmico:** leitura automática de uma planilha Google Sheets publicada em CSV (com atualização periódica a cada 30 segundos).
- **Busca e filtros por categoria:** Bovino, Miúdos Bovinos, Aves, Suínos, Pescados e Especiais.
- **Validação obrigatória de peso:** exige unidade explícita (`g` ou `kg`) para evitar pedidos ambíguos (ex.: `500g`, `1kg`, `1,5kg`).
- **Soma automática no carrinho:** adicionar o mesmo corte por peso mais de uma vez converte os valores para gramas internamente e soma o total (ex.: `500g` + `500g` = `1 kg`).
- **Persistência local:** o carrinho fica salvo no `localStorage` do navegador.
- **Envio pelo WhatsApp:** gera uma mensagem organizada com os itens, nome, endereço de entrega, forma de pagamento e observações.

## 🛠️ Tecnologias utilizadas
- **HTML5** e **CSS3**
- **JavaScript (ES6+)** puro, sem frameworks ou dependências de build
- **Google Sheets (CSV)** como fonte de dados dinâmica
- **Cloudflare Workers** (hospedagem estática)

## 📂 Estrutura dos arquivos
- `index.html` / `style.css` — página principal e estilos
- `catalog.js` — leitura do CSV, filtros, busca, validação de peso e adição ao carrinho
- `carrinho.html` / `carrinho.css` / `carrinho.js` — revisão do pedido e envio via WhatsApp
- `version.json` — controle simples de versão para evitar cache antigo

## ⚠️ Observações e limitações
- O site funciona como **catálogo digital e gerador de pedidos**, sem pagamento online ou servidor backend.
- Os preços e a disponibilidade finais são confirmados pela equipe do açougue pelo WhatsApp.
