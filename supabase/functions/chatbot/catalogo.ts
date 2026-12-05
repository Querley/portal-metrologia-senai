// Gerado a partir de lib/equipamentos.ts, lib/servicos.ts e lib/chatbot-metrologia.ts
export const CATALOGO_OFICIAL = {
  "equipamentos": [
    {
      "nome": "ZEISS DuraMax HTG 5/5/5",
      "resumo": "CMM compacta e robusta para inspeções dimensionais próximas ao ambiente produtivo.",
      "aplicacoes": [
        "Inspeção de peças usinadas",
        "Controle de recebimento e processo",
        "Validação de dispositivos e ferramentais",
        "Medição de geometrias e elementos dimensionais"
      ]
    },
    {
      "nome": "ZEISS O-INSPECT 5/4/3",
      "resumo": "Sistema multissensor para medições ópticas e táteis de peças com geometrias delicadas ou de difícil acesso.",
      "aplicacoes": [
        "Peças plásticas, estampadas e eletrônicas",
        "Componentes com detalhes pequenos",
        "Controle de contornos e bordas",
        "Inspeção de peças sensíveis ao contato"
      ]
    },
    {
      "nome": "ZEISS PRISMO VAST 09/24/07",
      "resumo": "CMM de alta precisão para geometrias complexas, scanning e inspeções dimensionais exigentes.",
      "aplicacoes": [
        "Componentes automotivos e de precisão",
        "Medição de engrenagens e superfícies complexas",
        "Validação de protótipos e ferramentais",
        "Inspeções com tolerâncias rigorosas"
      ]
    },
    {
      "nome": "ZEISS BOSELLO MAX 80-150",
      "resumo": "Sistema de raios X para detectar e avaliar descontinuidades internas sem seccionar a peça.",
      "aplicacoes": [
        "Fundidos e componentes automotivos",
        "Peças montadas e conjuntos",
        "Investigação de porosidade e inclusões",
        "Análise de falhas internas"
      ]
    },
    {
      "nome": "ZEISS ATOS Q 8M",
      "resumo": "Scanner industrial de luz azul estruturada para captura de superfícies, inspeção e engenharia reversa.",
      "aplicacoes": [
        "Inspeção de peças plásticas, fundidas e estampadas",
        "Engenharia reversa",
        "Desenvolvimento de produto e try-out",
        "Controle de manufatura aditiva"
      ]
    },
    {
      "nome": "ZEISS T-SCAN hawk 2",
      "resumo": "Scanner laser manual para capturar peças e estruturas no local, com mobilidade e precisão metrológica.",
      "aplicacoes": [
        "Engenharia reversa de peças e estruturas",
        "Inspeção no local",
        "Manutenção, reparo e revisão",
        "Digitalização de geometrias grandes ou de difícil acesso"
      ]
    }
  ],
  "servicos": [
    {
      "titulo": "Escaneamento 3D e digitalização de peças",
      "resumo": "Captura da geometria de peças e conjuntos para gerar dados tridimensionais utilizáveis em inspeção, documentação e engenharia."
    },
    {
      "titulo": "Engenharia reversa e reconstrução CAD",
      "resumo": "Reconstrução de modelos digitais a partir da peça física, apoiando manutenção, reprodução, melhoria e documentação técnica."
    },
    {
      "titulo": "Nacionalização e desenvolvimento de componentes",
      "resumo": "Apoio técnico para compreender, documentar e desenvolver componentes equivalentes ou adaptados às necessidades da indústria."
    },
    {
      "titulo": "Metrologia avançada ZEISS e inspeção dimensional",
      "resumo": "Medição de dimensões, forma, posição e geometrias complexas com tecnologias ZEISS e relatórios técnicos."
    },
    {
      "titulo": "Comparação CAD × peça física",
      "resumo": "Comparação nominal-real para localizar, visualizar e quantificar desvios entre o projeto digital e o componente produzido."
    },
    {
      "titulo": "Mapa de desgaste",
      "resumo": "Mapeamento de alterações geométricas e perda de material para apoiar diagnóstico, manutenção e acompanhamento de vida útil."
    },
    {
      "titulo": "Tomografia industrial para inspeção interna não destrutiva",
      "resumo": "Investigação de características internas sem seccionar a peça, conforme viabilidade técnica do material e da geometria."
    },
    {
      "titulo": "Análise de falhas, quebras e anomalias",
      "resumo": "Apoio metrológico à investigação de ocorrências, desvios e mecanismos de falha em componentes e conjuntos."
    },
    {
      "titulo": "Estruturação de árvore de equipamentos e peças críticas",
      "resumo": "Organização hierárquica de ativos, subconjuntos e componentes críticos para facilitar rastreabilidade e gestão técnica."
    },
    {
      "titulo": "Apoio na criação de almoxarifado virtual e biblioteca digital de peças",
      "resumo": "Estruturação de um acervo digital de peças, modelos e informações técnicas para consulta, reposição e continuidade operacional."
    }
  ],
  "instrucoesPorServico": {
    "escaneamento-3d-digitalizacao-pecas": [
      "1. Planejamento (definição de área de medição, lentes e preparação superficial)",
      "2. Digitalização (captura óptica/laser com ZEISS ATOS Q 8M ou T-SCAN hawk 2)",
      "3. Tratamento do modelo 3D (poligonização, limpeza de malha STL e alinhamento)",
      "4. Validação metrológica da qualidade da malha",
      "5. Entrega dos arquivos 3D e relatório técnico"
    ],
    "engenharia-reversa-reconstrucao-cad": [
      "1. Planejamento e análise funcional da peça física",
      "2. Digitalização tridimensional de alta densidade",
      "3. Criação do modelo CAD paramétrico/superfícies",
      "4. Validação (mapa de desvios CAD reconstruído × malha digitalizada)",
      "5. Entrega do modelo CAD (STEP/IGES) e documentação"
    ],
    "nacionalizacao-desenvolvimento-componentes": [
      "1. Planejamento e levantamento de requisitos de operação",
      "2. Medição dimensional e geométrica da peça referência",
      "3. Criação do modelo técnico e especificação de tolerâncias (GD&T)",
      "4. Validação técnica e dimensional",
      "5. Entrega do pacote técnico para fabricação nacional"
    ],
    "metrologia-avancada-inspecao-dimensional": [
      "1. Planejamento e estratégia CNC / estabilização térmica",
      "2. Medições em CMM (ZEISS PRISMO VAST, DuraMax HTG ou O-INSPECT)",
      "3. Análise dos resultados e cotas GD&T",
      "4. Validação do relatório técnico de medição",
      "5. Entrega do relatório oficial ao cliente"
    ],
    "comparacao-cad-peca-fisica": [
      "1. Planejamento e verificação do modelo CAD nominal",
      "2. Medição/digitalização da peça física",
      "3. Alinhamento (Best-Fit / RPS) e mapa cromático de desvios CAD × peça",
      "4. Validação do relatório de desvios",
      "5. Entrega do diagnóstico visual e numérico"
    ],
    "mapa-desgaste": [
      "1. Planejamento e definição da referência sem desgaste",
      "2. Medições tridimensionais do componente em uso",
      "3. Análise de perda volumétrica e mapa de desgaste",
      "4. Validação do mapa e relatório de vida útil",
      "5. Entrega técnica"
    ],
    "tomografia-industrial": [
      "1. Planejamento radiográfico (material, espessura, energia e fixação)",
      "2. Escaneamento por raios X / tomografia (ZEISS BOSELLO MAX 80-150)",
      "3. Processamento das imagens e avaliação interna não destrutiva (porosidade, trincas, montagem)",
      "4. Validação do laudo e imagens internas",
      "5. Entrega do relatório não destrutivo"
    ],
    "analise-falhas-quebras-anomalias": [
      "1. Planejamento da investigação e histórico da ocorrência",
      "2. Medição dimensional, óptica e/ou radiográfica da região afetada",
      "3. Análise metrológica da causa/anomalia geométrica",
      "4. Validação do relatório de investigação",
      "5. Entrega das evidências técnicas"
    ],
    "arvore-equipamentos-pecas-criticas": [
      "1. Planejamento do ativo/linha industrial",
      "2. Coleta das informações e triagem de criticidade",
      "3. Organização hierárquica da árvore de equipamentos e peças",
      "4. Validação com a engenharia de manutenção",
      "5. Entrega da estrutura rastreável"
    ],
    "almoxarifado-virtual-biblioteca-digital": [
      "1. Planejamento do acervo de sobressalentes",
      "2. Digitalização 3D e catalogação dos itens",
      "3. Organização dos modelos digitais e metadados técnicos",
      "4. Validação de integridade do acervo",
      "5. Disponibilização da biblioteca digital"
    ]
  },
  "eventos": {
    "pt-BR": [
      {
        "tipo": "recente",
        "data": "Agosto de 2026",
        "titulo": "Congresso SINDAG",
        "resumo": "O Centro apresentou suas capacidades e trocou experiências com profissionais do setor aeroagrícola e industrial durante o congresso.",
        "midias": [
          {
            "tipo": "imagem",
            "src": "/imagens/evento-congresso-sindag-2026.jpeg",
            "alt": "Equipe do Centro durante o Congresso SINDAG em agosto de 2026",
            "legenda": "Participação no Congresso SINDAG — agosto de 2026"
          }
        ]
      },
      {
        "tipo": "recente",
        "data": "Setembro de 2026",
        "titulo": "ExpoPeças 2026",
        "resumo": "A equipe participou da feira para aproximar a metrologia avançada ZEISS das demandas da indústria de componentes e reposição.",
        "midias": [
          {
            "tipo": "imagem",
            "src": "/imagens/evento-expopecas-2026.jpeg",
            "alt": "Equipe reunida durante a ExpoPeças em setembro de 2026",
            "legenda": "Participação na ExpoPeças — setembro de 2026"
          }
        ]
      },
      {
        "tipo": "agora",
        "data": "Em desenvolvimento",
        "titulo": "Portal de acompanhamento ampliado (Web & Mobile)",
        "resumo": "Plataforma integrada para solicitações, pré-propostas, execução em tempo real, conhecimento técnico e comunicação com o cliente.",
        "midias": [
          {
            "tipo": "video",
            "src": "/videos/portal-acompanhamento-servicos.mp4",
            "alt": "Demonstração do portal de acompanhamento dos serviços",
            "legenda": "Software para acompanhamento ampliado dos serviços"
          }
        ]
      },
      {
        "tipo": "proximo",
        "data": "Próximo passo",
        "titulo": "Caminho para a acreditação INMETRO",
        "resumo": "O Centro trabalha na preparação de processos, procedimentos e evidências técnicas para avançar rumo à acreditação."
      }
    ],
    "en": [
      {
        "tipo": "recente",
        "data": "August 2026",
        "titulo": "SINDAG Congress",
        "resumo": "The Center presented its metrology capabilities and exchanged experiences with industry professionals during the congress.",
        "midias": [
          {
            "tipo": "imagem",
            "src": "/imagens/evento-congresso-sindag-2026.jpeg",
            "alt": "Center team at the SINDAG Congress in August 2026",
            "legenda": "Participation in the SINDAG Congress — August 2026"
          }
        ]
      },
      {
        "tipo": "recente",
        "data": "September 2026",
        "titulo": "ExpoPeças 2026",
        "resumo": "The team attended the trade fair to connect advanced ZEISS metrology with the components and aftermarket industry.",
        "midias": [
          {
            "tipo": "imagem",
            "src": "/imagens/evento-expopecas-2026.jpeg",
            "alt": "Team gathered at ExpoPeças in September 2026",
            "legenda": "Participation in ExpoPeças — September 2026"
          }
        ]
      },
      {
        "tipo": "agora",
        "data": "In development",
        "titulo": "Expanded service tracking portal (Web & Mobile)",
        "resumo": "Integrated software connecting service requests, pre-proposals, real-time execution tracking and customer communication.",
        "midias": [
          {
            "tipo": "video",
            "src": "/videos/portal-acompanhamento-servicos.mp4",
            "alt": "Demonstration of the service tracking portal",
            "legenda": "Software for expanded service tracking"
          }
        ]
      },
      {
        "tipo": "proximo",
        "data": "Next step",
        "titulo": "Path toward INMETRO accreditation",
        "resumo": "The Center is preparing processes and technical evidence to advance toward official accreditation."
      }
    ],
    "de": [
      {
        "tipo": "recente",
        "data": "August 2026",
        "titulo": "SINDAG-Kongress",
        "resumo": "Das Zentrum stellte seine messtechnischen Kompetenzen vor und tauschte sich während des Kongresses mit Branchenfachleuten aus.",
        "midias": [
          {
            "tipo": "imagem",
            "src": "/imagens/evento-congresso-sindag-2026.jpeg",
            "alt": "Team des Zentrums auf dem SINDAG-Kongress im August 2026",
            "legenda": "Teilnahme am SINDAG-Kongress — August 2026"
          }
        ]
      },
      {
        "tipo": "recente",
        "data": "September 2026",
        "titulo": "ExpoPeças 2026",
        "resumo": "Das Team nahm an der Fachmesse teil, um moderne ZEISS-Messtechnik näher an die Komponentenindustrie zu bringen.",
        "midias": [
          {
            "tipo": "imagem",
            "src": "/imagens/evento-expopecas-2026.jpeg",
            "alt": "Team auf der ExpoPeças im September 2026",
            "legenda": "Teilnahme an der ExpoPeças — September 2026"
          }
        ]
      },
      {
        "tipo": "agora",
        "data": "In Entwicklung",
        "titulo": "Erweitertes Portal zur Auftragsverfolgung (Web & Mobile)",
        "resumo": "Integrierte Plattform für Anfragen, Vorangebote, Echtzeit-Ausführung und Kundenkommunikation.",
        "midias": [
          {
            "tipo": "video",
            "src": "/videos/portal-acompanhamento-servicos.mp4",
            "alt": "Demonstration des Portals zur Auftragsverfolgung",
            "legenda": "Software zur erweiterten Auftragsverfolgung"
          }
        ]
      },
      {
        "tipo": "proximo",
        "data": "Nächster Schritt",
        "titulo": "Weg zur INMETRO-Akkreditierung",
        "resumo": "Das Zentrum bereitet Prozesse und Nachweise vor, um die Akkreditierung voranzutreiben."
      }
    ]
  }
} as const;
