import { Link } from 'react-router-dom'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { useSessionStore } from '@/stores/session'

function HelpLink({ children, to }: { children: string; to: string }) {
  return <Link className="font-semibold text-brand-800 underline underline-offset-2" to={to}>{children}</Link>
}

export function HelpPage() {
  const user = useSessionStore((state) => state.user)
  const tenant = useSessionStore((state) => state.tenant)
  const canManage = user?.role === 'ADMIN' || user?.role === 'MANAGER'
  const canOperate = canManage || user?.role === 'CASHIER'
  const canManageRecipes = canManage && tenant?.businessType === 'RETAIL'

  return (
    <div className="grid gap-5">
      <PageHeader
        description="Orientações práticas para configurar a empresa e trabalhar no dia-a-dia."
        title="Manual e Ajuda"
      />

      <Card className="grid gap-4">
        <h2 className="text-lg font-semibold text-ink-900">Primeiros passos</h2>
        <ol className="grid list-decimal gap-3 pl-5 text-sm leading-6 text-ink-700">
          <li>
            Confirme os dados da empresa em <HelpLink to="/app/profile">Perfil e empresa</HelpLink>. O tipo de negócio e o NUIT não podem ser alterados nesta área.
          </li>
          <li>
            {user?.role === 'ADMIN'
              ? <>Crie contas para a equipa em <HelpLink to="/app/team">Equipa</HelpLink>. Atribua a cada pessoa apenas o cargo de que precisa e desactive o acesso quando deixar de trabalhar na empresa.</>
              : 'O Administrador da empresa cria as contas da equipa e atribui os respectivos cargos.'}
          </li>
          <li>
            {canOperate
              ? <>Antes de vender, abra um turno em <HelpLink to="/app/cash">Caixa</HelpLink> e indique o fundo de maneio existente no início do turno. Cada operador trabalha no seu próprio caixa.</>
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

      <Card className="grid gap-4">
        <h2 className="text-lg font-semibold text-ink-900">Produtos, matérias-primas e stock</h2>
        <ol className="grid list-decimal gap-3 pl-5 text-sm leading-6 text-ink-700">
          <li>
            {canManage
              ? <>Em <HelpLink to="/app/catalog">Catálogo</HelpLink>, crie primeiro uma categoria e depois registe os produtos com nome, preço e stock inicial.</>
              : 'Peça ao Administrador ou Gestor para registar os produtos no Catálogo.'}{' '}
            No Retalho, escolha a finalidade e a unidade: Unidade, Caixa, Pacote, Saco, Kg, Grama, Litro ou Metro.
          </li>
          <li>
            Escolha <strong>Produto de revenda</strong> para artigos comprados e vendidos sem transformação. Não precisa de criar uma ficha técnica para os vender.
          </li>
          <li>
            Se produzir ou transformar artigos, registe os componentes como <strong>Insumo / matéria-prima</strong> e o artigo produzido como <strong>Produto final</strong>.{' '}
            {canManageRecipes
              ? <>Em <HelpLink to="/app/recipes">Fichas técnicas</HelpLink>, indique a quantidade de cada insumo usada por unidade produzida.</>
              : 'O Administrador ou Gestor de uma empresa de Retalho pode configurar a ficha técnica.'}{' '}
            Ao vender o produto final, essas quantidades são descontadas do stock dos insumos.
          </li>
          <li>
            Use <strong>Entrada</strong> para reposições, <strong>Saída</strong> para perdas ou consumo fora de uma venda e <strong>Ajuste de stock</strong> para corrigir uma diferença de contagem. Registe sempre o motivo. Uma saída não pode deixar o stock negativo.
          </li>
          <li>
            Defina o stock mínimo de cada artigo. O Catálogo assinala os produtos cujo stock está no limite ou abaixo dele.
          </li>
        </ol>
      </Card>

      <Card className="grid gap-4">
        <h2 className="text-lg font-semibold text-ink-900">Ponto de venda e fecho do turno</h2>
        <ol className="grid list-decimal gap-3 pl-5 text-sm leading-6 text-ink-700">
          <li>{canOperate ? <>Abra o caixa em <HelpLink to="/app/cash">Caixa</HelpLink>.</> : 'Um operador autorizado deve abrir o caixa.'} O Ponto de venda só permite registar vendas com um turno aberto.</li>
          <li>{canOperate ? <>Em <HelpLink to="/app/pos">Ponto de venda</HelpLink>, pesquise o artigo ou leia o código de barras, ajuste a quantidade e confirme o total em Meticais.</> : 'No Ponto de venda, o operador pesquisa o artigo ou lê o código de barras, ajusta a quantidade e confirma o total em Meticais.'}</li>
          <li>Escolha o método de pagamento. Para uma venda a crédito, seleccione o cliente; para pagamento em numerário, indique o valor recebido e confira o troco.</li>
          <li>Conclua a venda e, se necessário, imprima o recibo interno. Os valores são apresentados em MT.</li>
          <li>Quando terminar o turno, {canOperate ? <>regresse a <HelpLink to="/app/cash">Caixa</HelpLink></> : 'o operador regressa a Caixa'}, conte o numerário físico e registe o fecho. Compare a contagem com o saldo do sistema e reveja eventuais diferenças.</li>
        </ol>
      </Card>

      <Card className="grid gap-4">
        <h2 className="text-lg font-semibold text-ink-900">Perguntas frequentes</h2>
        <dl className="grid gap-4 text-sm leading-6">
          <div>
            <dt className="font-semibold text-ink-900">Não consigo concluir uma venda. O que devo verificar?</dt>
            <dd className="text-ink-700">Confirme se existe um turno de caixa aberto, se o artigo está activo e se há stock suficiente. Para vendas a crédito, confirme também o cliente e o limite disponível.</dd>
          </div>
          <div>
            <dt className="font-semibold text-ink-900">O stock está errado. Como o corrijo?</dt>
            <dd className="text-ink-700">
              {canManage
                ? 'No Catálogo, abra o movimento de stock do produto e registe uma entrada, uma saída ou um ajuste com o motivo.'
                : 'Peça ao Administrador ou Gestor para registar uma entrada, uma saída ou um ajuste no Catálogo.'}
              {user?.role === 'ADMIN' ? ' Consulte o histórico para ver quem registou cada movimento.' : ' O Administrador pode consultar o histórico e identificar quem registou cada movimento.'}
            </dd>
          </div>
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
    </div>
  )
}
