import React, { useState } from 'react';
import { FileSpreadsheet, Download } from 'lucide-react';
import client from '../../api/client';
import { Card, CardHeader } from '../../components/Card';
import Button from '../../components/Button';
import { useToast } from '../../components/Toast';

export default function ExportTab() {
  const toast = useToast();
  const [loading, setLoading] = useState(false);

  async function handleExport() {
    setLoading(true);
    try {
      const response = await client.get('/exportar', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'relatorio.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Relatório gerado.');
    } catch {
      toast.error('Não foi possível gerar o relatório. Tente novamente.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader icon={FileSpreadsheet} title="Exportar relatório" subtitle="Planilha (.xlsx) com resumo, votos detalhados e lista de credenciados." />
      <Button icon={Download} loading={loading} onClick={handleExport}>
        Baixar relatório
      </Button>
    </Card>
  );
}
