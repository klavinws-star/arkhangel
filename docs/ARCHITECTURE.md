# Архитектура

```mermaid
flowchart LR
 A["ChatGPT / MCP"] --> B["Relay / OAuth"]
 B --> C["Проверка владельца и устройства"]
 C --> D["Windows: агент и панель"]
 D --> E["Разрешённая операция"]
 E --> D
 D --> B
 B --> A
 F["Владелец"] -->|"Согласие, пауза, отзыв"| D
 G["Сайт и справка"] --> F
```

Desktop: Go MCP, C# панель, OAuth PKCE, DPAPI. Relay: Node.js, маршрутизация и хранение состояния. Plugin: HTTPS MCP. Installer: WiX MSI. Website: HTML/CSS/JS.

Личный Desktop и QA — разные контуры. Публичная витрина не содержит работающего серверного подключения, ключей и полного агента.
