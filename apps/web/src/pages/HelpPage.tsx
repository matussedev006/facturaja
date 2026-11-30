import { Link } from 'react-router-dom'
import { Card } from '@/components/ui/Card'
import { ContactDetails } from '@/components/ContactDetails'
import { PageHeader } from '@/components/ui/PageHeader'
import type { BusinessType } from '@/lib/format'
import { useSessionStore } from '@/stores/session'

const businessNames: Record<BusinessType, string> = {
  RETAIL: 'Retalho e Produção',
  RESTAURANT: 'Restauração',
  SERVICES: 'Serviços',
  PHARMACY: 'Farmácia',
  CREDIT: 'Microcrédito',
}

function HelpLink({ children, to }: { children: string; to: string }) {
  return <Link className="font-semibold text-brand-800 underline underline-offset-2" to={to}>{children}</Link>
}

export function HelpPage() {
  const user = useSessionStore((state) => state.user)
  const tenant = useSessionStore((state) => state.tenant)
  const businessType = tenant?.businessType
  const canManage = user?.role === 'ADMIN' || user?.role === 'MANAGER'
  const canOperate = canManage || user?.role === 'CASHIER'
  const canManageRecipes = canManage && businessType === 'RETAIL'
  const businessName = businessType ? businessNames[businessType] : undefined

  return (
    <div className="grid gap-5">
      <PageHeader
        description={businessName
          ? `Orientações práticas para a sua empresa de ${businessName.toLowerCase()}.`
          : 'Orientações práticas para configurar a empresa e trabalhar no dia-a-dia.'}
        title="Manual e Ajuda"
      />

      <Card className="grid gap-4">
        <h2 className="text-lg font-semibold text-ink-900">Primeiros passos</h2>
        <ol className="grid list-decimal gap-3 pl-5 text-sm leading-6 text-ink-700">
          <li>
            {tenant
              ? <>Confirme os dados da empresa em <HelpLink to="/app/profile">Perfil e empresa</HelpLink>. O tipo de negócio e o NUIT não podem ser alterados nesta área.</>
              : 'Peça ao Administrador da empresa para confirmar os dados e o tipo de negócio no perfil da empresa.'}
          </li>
          <li>
            {user?.role === 'ADMIN'
              ? <>Crie contas para a equipa em <HelpLink to="/app/team">Equipa</HelpLink>. Atribua a cada pessoa apenas o cargo de que precisa e desactive o acesso quando deixar de trabalhar na empresa.</>
              : 'O Administrador da empresa cria as contas da equipa e atribui os respectivos cargos.'}
          </li>
          <li>
            {canOperate
              ? <>Antes de receber pagamentos, abra um turno em <HelpLink to="/app/cash">Caixa</HelpLink> e indique o fundo de maneio existente no início do turno. Cada operador trabalha no seu próprio caixa.</>
              : 'Os operadores autorizados abrem o turno de caixa e indicam o fundo de maneio inicial.'}
          </li>
          <li>
            {canManage
              ? <>Consulte o <HelpLink to="/app/dashboard">Painel</HelpLink> para acompanhar os principais indicadores.</>
              : 'O Administrador e o Gestor podem consultar os principais indicadores no Painel.'}{' '}
            O Plano Beta Gratuito não limita as funcionalidades disponíveis.
          </li>
        </ol>
      </Card>

      {businessType === 'RETAIL' && (
        <Card className="grid gap-4">
          <h2 className="text-lg font-semibold text-ink-900">Produtos, produção e stock</h2>
          <ol className="grid list-decimal gap-3 pl-5 text-sm leading-6 text-ink-700">
            <li>
              {canManage
                ? <>Em <HelpLink to="/app/catalog">Catálogo</HelpLink>, crie primeiro uma categoria e depois registe os produtos com nome, preço e stock inicial.</>
                : 'Peça ao Administrador ou Gestor para registar os produtos no Catálogo.'}{' '}
              Escolha a finalidade e uma unidade prática: Unidade, Caixa, Pacote, Saco, Kg, Grama, Litro ou Metro.
            </li>
            <li><strong>Produto de revenda</strong> serve para artigos comprados e vendidos sem transformação; não precisa de ficha técnica.</li>
            <li>
              Se produzir ou transformar artigos, registe os componentes como <strong>Insumo / matéria-prima</strong> e o artigo produzido como <strong>Produto final</strong>.{' '}
              {canManageRecipes
                ? <>Em <HelpLink to="/app/recipes">Fichas técnicas</HelpLink>, indique a quantidade de cada insumo usada por unidade produzida.</>
                : 'O Administrador ou Gestor pode configurar a ficha técnica.'}{' '}
              Ao vender o produto final, essas quantidades são descontadas do stock dos insumos.
            </li>
            <li>Use <strong>Entrada</strong> para reposições, <strong>Saída</strong> para perdas ou consumo fora de uma venda e <strong>Ajuste de stock</strong> para corrigir uma contagem. Registe o motivo; uma saída não pode deixar o stock negativo.</li>
            <li>Defina o stock mínimo. O Catálogo assinala os artigos cujo stock está no limite ou abaixo dele.</li>
          </ol>
        </Card>
      )}

      {businessType === 'PHARMACY' && (
        <Card className="grid gap-4">
          <h2 className="text-lg font-semibold text-ink-900">Medicamentos, apresentações e validade</h2>
          <ol className="grid list-decimal gap-3 pl-5 text-sm leading-6 text-ink-700">
            <li>
              {canManage
                ? <>Em <HelpLink to="/app/catalog">Catálogo</HelpLink>, registe cada medicamento ou produto farmacêutico com o nome e a apresentação bem identificados, o preço e a unidade correspondente.</>
                : 'Peça ao Administrador ou Gestor para registar os medicamentos e produtos farmacêuticos no Catálogo, com apresentação, preço e unidade identificados.'}
              {' '}Use uma designação clara para distinguir embalagens e apresentações diferentes.
            </li>
            <li>
              Registe cada lote em <HelpLink to="/app/batches">Lotes e validades</HelpLink>, indicando o produto, o número do lote, a quantidade e a data de validade. Confirme estes dados ao receber novos produtos.
            </li>
            <li>
              Consulte os alertas de validade e ajuste o período apresentado. A lista mostra lotes próximos de vencer dentro do período escolhido; verifique os produtos e siga os procedimentos da farmácia para os que estão próximos ou fora de validade.
            </li>
            <li>
              Registe as entradas, saídas ou correcções de stock no <HelpLink to="/app/catalog">Catálogo</HelpLink>, sempre com o motivo. Faça conferências regulares entre as quantidades registadas e as existentes.
            </li>
          </ol>
        </Card>
      )}

      {businessType === 'RESTAURANT' && (
        <Card className="grid gap-4">
          <h2 className="text-lg font-semibold text-ink-900">Artigos, mesas e comandas</h2>
          <ol className="grid list-decimal gap-3 pl-5 text-sm leading-6 text-ink-700">
            <li>
              {canManage
                ? <>No <HelpLink to="/app/catalog">Catálogo</HelpLink>, registe os artigos do menu com nomes claros e preços actualizados.</>
                : 'Peça ao Administrador ou Gestor para manter os artigos do menu e os preços actualizados no Catálogo.'}
            </li>
            <li>Em <HelpLink to="/app/restaurant">Mesas e comandas</HelpLink>, seleccione a mesa e registe os artigos pedidos. Acompanhe o estado da comanda durante a preparação e a entrega.</li>
            <li>Quando a conta estiver pronta, confira os artigos e o total com o cliente e conclua o pagamento no caixa aberto.</li>
            <li>Registe entradas, saídas e ajustes de stock no Catálogo quando aplicável, indicando sempre o motivo.</li>
          </ol>
        </Card>
      )}

      {businessType === 'SERVICES' && (
        <Card className="grid gap-4">
          <h2 className="text-lg font-semibold text-ink-900">Clientes e ordens de serviço</h2>
          <ol className="grid list-decimal gap-3 pl-5 text-sm leading-6 text-ink-700">
            <li>Registe os clientes em <HelpLink to="/app/customers">Clientes</HelpLink> para associar cada trabalho à pessoa ou empresa certa.</li>
            <li>
              Em <HelpLink to="/app/service-orders">Ordens de serviço</HelpLink>, registe o título do trabalho, o valor total, o sinal recebido e, se necessário, a data de entrega.
            </li>
            <li>Actualize o estado da ordem à medida que o trabalho avança e acompanhe o saldo em dívida antes de concluir a entrega.</li>
            <li>Use <HelpLink to="/app/cash">Caixa</HelpLink> para abrir o turno e registar os recebimentos. Os valores da aplicação são apresentados em Meticais (MT).</li>
          </ol>
        </Card>
      )}

      {businessType === 'CREDIT' && (
        <Card className="grid gap-4">
          <h2 className="text-lg font-semibold text-ink-900">Clientes e acompanhamento de crédito</h2>
          <ol className="grid list-decimal gap-3 pl-5 text-sm leading-6 text-ink-700">
            <li>Registe e confirme os dados do cliente em <HelpLink to="/app/customers">Clientes</HelpLink> antes de criar um empréstimo.</li>
            <li>Em <HelpLink to="/app/loans">Empréstimos</HelpLink>, registe o capital, a taxa de juro e a data de vencimento acordada. Confirme os valores e as condições antes de guardar.</li>
            <li>Acompanhe os estados, os vencimentos e os alertas de incumprimento. Actualize o estado do empréstimo quando a situação mudar.</li>
            <li>Registe e confira os movimentos de caixa associados à operação, quando aplicável. Os valores são apresentados em Meticais (MT).</li>
          </ol>
        </Card>
      )}

      {!businessType && (
        <Card className="grid gap-4">
          <h2 className="text-lg font-semibold text-ink-900">Registos e controlo da operação</h2>
          <ol className="grid list-decimal gap-3 pl-5 text-sm leading-6 text-ink-700">
            <li>Use as áreas disponíveis no menu para registar clientes, artigos ou serviços, conforme a actividade da empresa.</li>
            <li>Registe cada operação com os dados acordados com o cliente e confira os valores em Meticais (MT).</li>
            <li>Quando a actividade envolver stock, mantenha as quantidades actualizadas e registe o motivo de cada movimento.</li>
            <li>Peça ao Administrador para confirmar o tipo de negócio no perfil, de modo a consultar orientações específicas para a empresa.</li>
          </ol>
        </Card>
      )}

      <Card className="grid gap-4">
        <h2 className="text-lg font-semibold text-ink-900">
          {businessType === 'RESTAURANT'
            ? 'Caixa, pagamento e fecho do turno'
            : businessType === 'SERVICES'
              ? 'Recebimentos e fecho do turno'
              : businessType === 'CREDIT'
                ? 'Caixa e fecho do turno'
                : 'Atendimento, vendas e fecho do turno'}
        </h2>
        <ol className="grid list-decimal gap-3 pl-5 text-sm leading-6 text-ink-700">
          <li>
            {canOperate
              ? <>Abra o turno em <HelpLink to="/app/cash">Caixa</HelpLink> antes de receber pagamentos.</>
              : <>Um operador autorizado deve abrir o turno em <HelpLink to="/app/cash">Caixa</HelpLink> antes de receber pagamentos.</>}
          </li>
          {businessType === 'RESTAURANT' ? (
            <li>Registe pedidos e acompanhe as comandas em <HelpLink to="/app/restaurant">Mesas e comandas</HelpLink>. Confira a conta da mesa antes de cobrar.</li>
          ) : businessType === 'SERVICES' ? (
            <li>Consulte a ordem de serviço e confirme o valor recebido antes de registar o pagamento no fluxo de caixa.</li>
          ) : businessType === 'CREDIT' ? (
            <li>Consulte os dados do cliente e do empréstimo antes de registar um movimento relacionado com a operação.</li>
          ) : (
            <li>
              {canOperate
                ? <>Em <HelpLink to="/app/pos">Ponto de venda</HelpLink>, pesquise o artigo, confirme a apresentação e a quantidade e confira o total.</>
                : 'No Ponto de venda, o operador pesquisa o artigo, confirma a apresentação e a quantidade e confere o total.'}
            </li>
          )}
          {businessType !== 'RESTAURANT' && businessType !== 'SERVICES' && businessType !== 'CREDIT' && (
            <li>Escolha o método de pagamento; para numerário, indique o valor recebido e confira o troco. Os valores são apresentados em MT.</li>
          )}
          {businessType === 'SERVICES' && <li>Confira o total e o sinal registados na ordem e registe o recebimento no caixa, quando aplicável.</li>}
          <li>
            No fim do turno, {canOperate ? <>regresse a <HelpLink to="/app/cash">Caixa</HelpLink></> : 'o operador regressa a Caixa'}, conte o numerário físico e registe o fecho. Compare a contagem com o saldo do sistema e reveja eventuais diferenças.
          </li>
        </ol>
      </Card>

      <Card className="grid gap-4">
        <h2 className="text-lg font-semibold text-ink-900">Perguntas frequentes</h2>
        <dl className="grid gap-4 text-sm leading-6">
          <div>
            <dt className="font-semibold text-ink-900">
              {businessType === 'PHARMACY'
                ? 'Como acompanho os lotes próximos da validade?'
                : businessType === 'RESTAURANT'
                  ? 'Como acompanho um pedido de uma mesa?'
                  : businessType === 'SERVICES'
                    ? 'Como acompanho um trabalho em curso?'
                    : businessType === 'CREDIT'
                      ? 'Como vejo empréstimos por estado?'
                      : 'Não consigo concluir uma operação. O que devo verificar?'}
            </dt>
            <dd className="text-ink-700">
              {businessType === 'PHARMACY'
                ? <>Abra <HelpLink to="/app/batches">Lotes e validades</HelpLink> e escolha o período do alerta. Confirme o número do lote e a data registados com a embalagem.</>
                : businessType === 'RESTAURANT'
                  ? <>Abra <HelpLink to="/app/restaurant">Mesas e comandas</HelpLink>, seleccione a mesa e consulte os artigos e o estado de cada pedido.</>
                  : businessType === 'SERVICES'
                    ? <>Consulte <HelpLink to="/app/service-orders">Ordens de serviço</HelpLink> e filtre pelo estado. A página também apresenta o sinal e o saldo em dívida.</>
                    : businessType === 'CREDIT'
                      ? <>Em <HelpLink to="/app/loans">Empréstimos</HelpLink>, filtre pelo estado e confira os vencimentos e os alertas apresentados.</>
                      : <>Confirme se o turno está aberto, se os dados da operação estão correctos e se existe stock suficiente, quando aplicável.</>}
            </dd>
          </div>
          {(businessType === 'RETAIL' || businessType === 'PHARMACY' || !businessType) && (
            <div>
              <dt className="font-semibold text-ink-900">O stock está errado. Como o corrijo?</dt>
              <dd className="text-ink-700">
                {canManage
                  ? <>No <HelpLink to="/app/catalog">Catálogo</HelpLink>, registe uma entrada, uma saída ou um ajuste com o motivo.</>
                  : 'Peça ao Administrador ou Gestor para registar uma entrada, uma saída ou um ajuste no Catálogo.'}
                {' '}{user?.role === 'ADMIN' ? 'Consulte o histórico para ver quem registou cada movimento.' : 'O Administrador pode consultar o histórico e identificar quem registou cada movimento.'}
              </dd>
            </div>
          )}
          <div>
            <dt className="font-semibold text-ink-900">Um funcionário não consegue entrar.</dt>
            <dd className="text-ink-700">O Administrador deve confirmar em Equipa se a conta está activa e se o funcionário está a usar o e-mail e a palavra-passe correctos. As permissões dependem do cargo atribuído.</dd>
          </div>
          <div>
            <dt className="font-semibold text-ink-900">Preciso de ajuda ou quero sugerir uma melhoria.</dt>
            <dd className="text-ink-700">
              {user?.role === 'SUPERADMIN'
                ? 'Consulte os comentários enviados na área Plataforma.'
                : <>Use o botão <strong>Enviar feedback / Avaliar</strong> no topo da aplicação.</>}{' '}
              Para qualquer erro, tente novamente; se persistir, indique a página e a mensagem apresentada no feedback.
            </dd>
          </div>
        </dl>
      </Card>

      <Card className="grid gap-4">
        <div className="grid gap-2">
          <h2 className="text-lg font-semibold text-ink-900">Sobre o FacturaJá e a MathTech</h2>
          <p className="text-sm leading-6 text-ink-700">
            O FacturaJá é um sistema de gestão comercial, ponto de venda e controlo de stock,
            desenvolvido para apoiar pequenas e médias empresas em Moçambique.
          </p>
          <p className="text-sm leading-6 text-ink-700">
            A MathTech é a empresa de software responsável pelo desenvolvimento do FacturaJá.
          </p>
        </div>
        <div className="grid gap-4 border-t border-ink-100 pt-4 sm:grid-cols-2 sm:items-start">
          <div className="grid content-start gap-1">
            <h3 className="text-sm font-semibold text-ink-900">Versão actual</h3>
            <p className="text-sm text-ink-600">Plano Beta</p>
          </div>
          <div className="grid content-start gap-2">
            <h3 className="text-sm font-semibold text-ink-900">Contactos de suporte</h3>
            <ContactDetails />
          </div>
        </div>
      </Card>
    </div>
  )
}
